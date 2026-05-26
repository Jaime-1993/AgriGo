const cloudinary = require("../config/cloudinaryConfig");

/**
 * Faz upload de uma imagem Base64 para o Cloudinary
 * @param {string} base64String - Imagem em Base64 (ex: data:image/jpeg;base64,...)
 * @returns {Promise<string>} - URL pública da imagem
 */
const uploadToCloudinary = async (base64String) => {
  try {
    // Verificar se recebemos uma string válida
    if (!base64String) {
      throw new Error("Base64 string não fornecida");
    }

    // Upload para o Cloudinary
    const result = await cloudinary.uploader.upload(base64String, {
      folder: "agrigo/fotos_tarefas", // Pasta onde as imagens vão ficar
      use_filename: true, // Usar nome original do ficheiro (se disponível)
      unique_filename: true, // Adicionar um identificador único ao nome
    });

    // Mostrar URL no console para debug (opcional)
    console.log(
      "Upload para Cloudinary realizado com sucesso. URL:",
      result.secure_url,
    );

    // Retornar a URL pública (result.secure_url)
    return result.secure_url;
  } catch (error) {
    console.error("Erro no upload para Cloudinary:", error);
    throw new Error("Falha ao fazer upload da imagem para o Cloudinary");
  }
};

module.exports = { uploadToCloudinary };
