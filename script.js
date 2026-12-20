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

// Melhora contraste, ajusta tamanho e inverte automaticamente prints em Modo Escuro
function prepararImagemParaOCR(arquivo) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);

    img.onload = () => {
      URL.revokeObjectURL(url);

      let largura = img.width;
      let altura = img.height;

      // Amplia prints recortados pequenos e reduz fotos gigantes de câmera
      if (largura < 800) {
        const escala = Math.min(2, 1200 / largura);
        largura = Math.round(largura * escala);
        altura = Math.round(altura * escala);
      } else if (largura > 1600) {
        const escala = 1600 / largura;
        largura = Math.round(largura * escala);
        altura = Math.round(altura * escala);
      }

      const canvas = document.createElement("canvas");
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext("2d");

      ctx.drawImage(img, 0, 0, largura, altura);

      const imgData = ctx.getImageData(0, 0, largura, altura);
      const dados = imgData.data;

      // Verifica se a imagem é predominantemente escura (ex: Modo Escuro)
      let somaBrilho = 0;
      for (let i = 0; i < dados.length; i += 4) {
        somaBrilho += 0.299 * dados[i] + 0.587 * dados[i + 1] + 0.114 * dados[i + 2];
      }
      const brilhoMedio = somaBrilho / (dados.length / 4);
      const ehModoEscuro = brilhoMedio < 128;

      // Converte para escala de cinza, inverte se for escuro e aplica contraste
      const contraste = 1.45;
      for (let i = 0; i < dados.length; i += 4) {
        let cinza = 0.299 * dados[i] + 0.587 * dados[i + 1] + 0.114 * dados[i + 2];

        if (ehModoEscuro) {
          cinza = 255 - cinza;
        }

        cinza = (cinza - 128) * contraste + 128;
        cinza = Math.max(0, Math.min(255, cinza));

        dados[i] = cinza;
        dados[i + 1] = cinza;
        dados[i + 2] = cinza;
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(canvas);
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };

    img.src = url;
  });
}

// Limpa horários de mensagens e ruídos comuns do OCR
function limparTexto(texto) {
  return texto
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, "") // Remove horários tipo 15:34
    .replace(/[✓✔»«|~_^<>]+/g, "") // Remove ícones de confirmação e ruídos
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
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
    const imagemTratada = await prepararImagemParaOCR(arquivo);

    const resultado = await Tesseract.recognize(imagemTratada, "por", {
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

    const textoLimpo = limparTexto(resultado.data.text);

    areaStatus.classList.add("oculto");
    areaResultado.classList.remove("oculto");

    if (!textoLimpo) {
      textoAtual =
        "Não encontrei nenhum texto legível nessa imagem. Tente tirar a foto mais de perto, em um local bem iluminado e com letras impressas.";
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
