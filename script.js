const WORKER_URL = "https://le-pra-mim-api.ramirezmoraix.workers.dev";

const inputCamera = document.getElementById("input-camera");
const inputGaleria = document.getElementById("input-galeria");
const btnAjuda = document.getElementById("btn-ajuda");
const btnOuvir = document.getElementById("btn-ouvir");
const btnParar = document.getElementById("btn-parar");
const btnVelocidade = document.getElementById("btn-velocidade");

const areaStatus = document.getElementById("area-status");
const mensagemStatus = document.getElementById("mensagem-status");
const barraProgresso = document.getElementById("barra-progresso");

const areaResultado = document.getElementById("area-resultado");
const previewImagem = document.getElementById("preview-imagem");
const textoExtraidoEl = document.getElementById("texto-extraido");

let textoAtual = "";
let velocidadeFala = 1.0;

window.speechSynthesis.onvoiceschanged = () => {
  window.speechSynthesis.getVoices();
};

function falar(texto) {
  if (!("speechSynthesis" in window)) {
    alert("Seu navegador não suporta leitura por voz.");
    return;
  }

  window.speechSynthesis.cancel();

  const fala = new SpeechSynthesisUtterance(texto);
  fala.lang = "pt-BR";
  fala.rate = velocidadeFala;

  const vozes = window.speechSynthesis.getVoices();
  const vozBR =
    vozes.find((v) => v.lang.includes("pt-BR")) ||
    vozes.find((v) => v.lang.includes("pt"));
  if (vozBR) {
    fala.voice = vozBR;
  }

  window.speechSynthesis.speak(fala);
}

function pararFala() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function converterImagemParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);

    img.onload = () => {
      URL.revokeObjectURL(url);

      const limite = 1280;
      let largura = img.width;
      let altura = img.height;

      if (largura > limite || altura > limite) {
        const escala = Math.min(limite / largura, limite / altura);
        largura = Math.round(largura * escala);
        altura = Math.round(altura * escala);
      }

      const canvas = document.createElement("canvas");
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, largura, altura);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      const base64 = dataUrl.split(",")[1];
      resolve({ imageBase64: base64, mimeType: "image/jpeg" });
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };

    img.src = url;
  });
}

async function processarImagem(arquivo) {
  if (!arquivo) return;

  pararFala();

  const urlImagem = URL.createObjectURL(arquivo);
  previewImagem.src = urlImagem;

  areaResultado.classList.add("oculto");
  areaStatus.classList.remove("oculto");
  mensagemStatus.textContent = "Preparando imagem...";
  barraProgresso.style.width = "25%";

  falar("Aguarde um momento. Estou lendo a imagem.");

  try {
    const { imageBase64, mimeType } = await converterImagemParaBase64(arquivo);

    mensagemStatus.textContent = "Lendo texto com inteligência artificial...";
    barraProgresso.style.width = "65%";

    const resposta = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64, mimeType }),
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(dados.erro || `Erro HTTP ${resposta.status}`);
    }

    barraProgresso.style.width = "100%";

    areaStatus.classList.add("oculto");
    areaResultado.classList.remove("oculto");

    if (!dados.texto || dados.texto === "SEM_TEXTO") {
      textoAtual =
        "Não encontrei nenhum texto legível nessa imagem. Tente aproximar um pouco mais e tirar a foto novamente.";
      textoExtraidoEl.textContent = textoAtual;
      falar(textoAtual);
      return;
    }

    textoAtual = dados.texto;
    textoExtraidoEl.textContent = textoAtual;
    falar(textoAtual);
  } catch (erro) {
    console.error("Erro ao ler imagem:", erro);
    areaStatus.classList.add("oculto");
    areaResultado.classList.remove("oculto");
    textoAtual =
      "Não foi possível ler a imagem agora. Verifique sua conexão com a internet e tente novamente.";
    textoExtraidoEl.textContent = `${textoAtual}\n\n(Detalhe técnico: ${erro.message})`;
    falar(textoAtual);
  }
}

inputCamera.addEventListener("change", (e) => {
  processarImagem(e.target.files[0]);
  e.target.value = "";
});

inputGaleria.addEventListener("change", (e) => {
  processarImagem(e.target.files[0]);
  e.target.value = "";
});

btnAjuda.addEventListener("click", () => {
  falar(
    "Bem-vindo ao Lê Pra Mim. Aperte o botão azul com a câmera para tirar foto de um papel, remédio, bilhete ou placa. Ou aperte o botão verde para escolher uma foto da tela na sua galeria. Depois é só aguardar que eu vou ler tudo em voz alta para você."
  );
});

btnOuvir.addEventListener("click", () => {
  if (textoAtual) falar(textoAtual);
});

btnParar.addEventListener("click", () => {
  pararFala();
});

btnVelocidade.addEventListener("click", () => {
  if (velocidadeFala === 1.0) {
    velocidadeFala = 0.75;
    btnVelocidade.textContent = "🐢 Voz: Devagar";
    falar("Velocidade ajustada para mais devagar.");
  } else {
    velocidadeFala = 1.0;
    btnVelocidade.textContent = "🐢 Voz: Normal";
    falar("Velocidade ajustada para normal.");
  }
});
