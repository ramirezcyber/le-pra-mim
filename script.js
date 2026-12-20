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

// Reduz apenas fotos muito grandes de câmera sem distorcer cores ou textura
function redimensionarSeNecessario(arquivo) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);

    img.onload = () => {
      URL.revokeObjectURL(url);

      const limite = 1600;
      if (img.width <= limite && img.height <= limite) {
        resolve(arquivo);
        return;
      }

      const escala = Math.min(limite / img.width, limite / img.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(arquivo);
    };

    img.src = url;
  });
}

function limparTexto(texto) {
  return texto
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, "") // Remove horários (ex: 15:34)
    .replace(/[✓✔»«|~_^<>[\]{}]+/g, "") // Remove símbolos estranhos
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Mantém apenas palavras com boa confiança, eliminando ruído de fundo/textura
function extrairTextoConfiavel(data) {
  if (data.lines && data.lines.length > 0) {
    const linhasBoas = data.lines
      .map((linha) => {
        if (!linha.words || linha.words.length === 0) return "";

        const palavras = linha.words
          .filter((palavra) => {
            const t = palavra.text.trim();
            if (!t) return false;
            if (palavra.confidence < 55) return false;
            if (t.length === 1 && !/^[aAeEoOéÉàÀ0-9]$/.test(t)) return false;
            return true;
          })
          .map((palavra) => palavra.text.trim());

        return palavras.join(" ");
      })
      .filter((linha) => linha.length > 0);

    if (linhasBoas.length > 0) {
      return limparTexto(linhasBoas.join("\n"));
    }
  }

  return limparTexto(data.text || "");
}

async function processarImagem(arquivo) {
  if (!arquivo) return;

  pararFala();

  const urlImagem = URL.createObjectURL(arquivo);
  previewImagem.src = urlImagem;

  areaResultado.classList.add("oculto");
  areaStatus.classList.remove("oculto");
  mensagemStatus.textContent = "Preparando imagem...";
  barraProgresso.style.width = "10%";

  falar("Aguarde um momento. Estou lendo a imagem.");

  try {
    const imagemPronta = await redimensionarSeNecessario(arquivo);

    const resultado = await Tesseract.recognize(imagemPronta, "por", {
      logger: (info) => {
        if (info.status === "loading language traineddata") {
          mensagemStatus.textContent = "Carregando idioma português...";
          barraProgresso.style.width = "30%";
        } else if (info.status === "recognizing text") {
          const porcentagem = Math.round(info.progress * 100);
          mensagemStatus.textContent = `Lendo texto: ${porcentagem}%`;
          barraProgresso.style.width = `${Math.max(30, porcentagem)}%`;
        }
      },
    });

    const textoLimpo = extrairTextoConfiavel(resultado.data);

    areaStatus.classList.add("oculto");
    areaResultado.classList.remove("oculto");

    if (!textoLimpo) {
      textoAtual =
        "Não encontrei nenhum texto legível nessa imagem. Tente tirar a foto mais de perto, em um local bem iluminado e com fundo claro.";
      textoExtraidoEl.textContent = textoAtual;
      falar(textoAtual);
      return;
    }

    textoAtual = textoLimpo;
    textoExtraidoEl.textContent = textoAtual;
    falar(textoAtual);
  } catch (erro) {
    console.error("Erro ao ler imagem:", erro);
    areaStatus.classList.add("oculto");
    areaResultado.classList.remove("oculto");
    textoAtual =
      "Ocorreu um erro ao ler a imagem. Verifique sua conexão com a internet e tente novamente.";
    textoExtraidoEl.textContent = textoAtual;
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
    "Bem-vindo ao Lê Pra Mim. Aperte o botão azul com a câmera para tirar foto de um papel impresso, caixa de remédio ou placa. Ou aperte o botão verde para escolher uma foto da tela na sua galeria. Depois é só aguardar que eu vou ler tudo em voz alta para você."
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
