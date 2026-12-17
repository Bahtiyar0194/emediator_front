// Подготовка картинок перед отправкой: фото с телефона весит 5–10 МБ, а серверу
// хватает намного меньшего. Браузер сам поворачивает снимок по отметке камеры.

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Not an image"));
    };
    image.src = url;
  });

const draw = (image, source, width, height) =>
  new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    // У JPEG нет прозрачности: без заливки прозрачный фон станет чёрным
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Canvas is empty"))), "image/jpeg", 0.88);
  });

// Квадрат из середины — для аватара
export const squarePhoto = async (file, maxSize = 640) => {
  const image = await loadImage(file);
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height);
  const size = Math.min(side, maxSize);

  return draw(
    image,
    { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side },
    size,
    size,
  );
};

// Уменьшить большой снимок документа; PDF и небольшие файлы возвращаются как есть
export const shrinkPhoto = async (file, maxSide = 2200, maxBytes = 900 * 1024) => {
  if (!file.type.startsWith("image/") || file.size <= maxBytes) return file;

  const image = await loadImage(file);
  const { naturalWidth: width, naturalHeight: height } = image;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const blob = await draw(
    image,
    { x: 0, y: 0, width, height },
    Math.round(width * scale),
    Math.round(height * scale),
  );

  return new File([blob], `${file.name.replace(/\.\w+$/, "")}.jpg`, { type: "image/jpeg" });
};
