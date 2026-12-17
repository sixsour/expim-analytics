export const catalog: Record<
  string,
  { id: number; title: string; model: string; image: string }
> = {
  "Товар А": {
    id: 1,
    title: "Лампа «Орбита»",
    model: "Орбита",
    image: "/orbita.png",
  },
  "Товар Б": {
    id: 2,
    title: "Колонка «Ритм»",
    model: "Ритм",
    image: "/ritm.png",
  },
  wave: {
    id: 3,
    title: "Наушники «Волна»",
    model: "Волна",
    image: "/wave.png",
  },
  pixel: {
    id: 4,
    title: "Мышь «Пиксель»",
    model: "Пиксель",
    image: "/pixel.png",
  },
  takt: { id: 5, title: "Часы «Такт»", model: "Такт", image: "/takt.png" },
  click: {
    id: 6,
    title: "Клавиатура «Клик»",
    model: "Клик",
    image: "/click.png",
  },
  frame: { id: 7, title: "Камера «Кадр»", model: "Кадр", image: "/frame.png" },
  echo: { id: 8, title: "Микрофон «Эхо»", model: "Эхо", image: "/echo.png" },
  breeze: {
    id: 9,
    title: "Вентилятор «Бриз»",
    model: "Бриз",
    image: "/breeze.png",
  },
  solo: {
    id: 10,
    title: "Термокружка «Соло»",
    model: "Соло",
    image: "/solo.png",
  },
};
