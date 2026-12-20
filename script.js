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
let velocidadeFala = 1.0; // 1.0 = Normal, 0.75 = Mais devagar

// Garante o carregamento das vozes do navegador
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
  const vozBR = vozes.find((v) => v.lang.includes("pt-BR")) || vozes.find((v) => v.lang.includes("pt"));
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

async function processarImagem(arquivo) {
  if (!arquivo) return;

  pararFala();

  // Mostra prévia da imagem
  const urlImagem = URL.createObjectURL(arquivo);
  previewImagem.src = urlImagem;

  // Exibe barra de progresso
  areaResultado.classList.add("oculto");
  areaStatus.classList.remove("oculto");
  mensagemStatus.textContent = "Aguarde, lendo a imagem...";
  barraProgresso.style.width = "10%";

  falar("Aguarde um momento. Estou lendo a imagem.");

  try {
    const resultado = await Tesseract.recognize(arquivo, "por", {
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

    const textoLimpo = resultado.data.text
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    areaStatus.classList.add("oculto");
    areaResultado.classList.remove("oculto");

    if (!textoLimpo) {
      textoAtual = "Não encontrei nenhum texto legível nessa imagem. Tente tirar a foto mais de perto e em um local bem iluminado.";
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
    textoAtual = "Ocorreu um erro ao ler a imagem. Verifique sua conexão com a internet e tente novamente.";
    textoExtraidoEl.textContent = textoAtual;
    falar(textoAtual);
  }
}

// Eventos dos botões de câmera e galeria
inputCamera.addEventListener("change", (e) => {
  processarImagem(e.target.files[0]);
  e.target.value = "";
});

inputGaleria.addEventListener("change", (e) => {
  processarImagem(e.target.files[0]);
  e.target.value = "";
});

// Botão de instruções faladas
btnAjuda.addEventListener("click", () => {
  falar(
    "Bem-vindo ao Lê Pra Mim. Aperte o botão azul com a câmera para tirar foto de um papel, remédio ou placa. Ou aperte o botão verde para escolher um print da sua galeria. Depois é só aguardar que eu vou ler tudo em voz alta para você."
  );
});

// Controles de áudio
btnOuvir.addEventListener("click", () => {
  if (textoAtual) falar(textoAtual);
});

btnParar.addEventListener("click", () => {
  pararFala();
});

btnVelocidade.addEventListener("click", () => {
  if (velocidadeFala === 1.0) {
    velocidadeFala = 0.75;
    btnVelocidade.textContent = " Voz: Devagar";
    falar("Velocidade ajustada para mais devagar.");
  } else {
    velocidadeFala = 1.0;
    btnVelocidade.textContent = " Voz: Normal";
    falar("Velocidade ajustada para normal.");
  }
});