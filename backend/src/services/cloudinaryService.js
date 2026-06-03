const cloudinary = require("../config/cloudinaryConfig");

// Faz upload de uma imagem Base64 para o Cloudinary e devolve a URL pública
const uploadToCloudinary = async (base64String) => {
  try {
    if (!base64String) {
      throw new Error("Base64 string não fornecida");
    }

    const result = await cloudinary.uploader.upload(base64String, {
      folder: "agrigo/fotos_tarefas",
      use_filename: true,
      unique_filename: true,
    });

    return result.secure_url;
  } catch (error) {
    console.error("Erro no upload para Cloudinary:", error);
    throw new Error("Falha ao fazer upload da imagem para o Cloudinary");
  }
};

module.exports = { uploadToCloudinary };
