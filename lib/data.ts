export interface Feature {
  title: string;
  description: string;
  icon: string;
  status: "active" | "coming-soon";
}

export interface HomeData {
  tagline: string;
  description: string;
  features: Feature[];
}

export const homeData: HomeData = {
  tagline: "Создавай музыку с помощью ИИ",
  description:
    "Генерируй MIDI-инструменты по текстовому описанию, редактируй дорожки в piano roll, добавляй вокал и экспортируй в MIDI или WAV. Всё в одном месте.",
  features: [
    {
      title: "Генерация MIDI",
      description:
        "Опиши жанр, настроение и инструменты — ИИ создаст MIDI-дорожку под твои задачи.",
      icon: "sparkles",
      status: "coming-soon",
    },
    {
      title: "Piano Roll",
      description:
        "Встроенный MIDI-редактор с фортепианной ролл-лентой. Перемещай, добавляй и удаляй ноты.",
      icon: "piano",
      status: "coming-soon",
    },
    {
      title: "Генерация вокала",
      description:
        "Введи текст песни, выбери тип голоса — приложение создаст вокальную MIDI-дорожку.",
      icon: "mic",
      status: "active",
    },
    {
      title: "Свои треки + вокал",
      description:
        "Загрузи свои MIDI-файлы. ИИ проанализирует гармонию и темп и наложит вокал.",
      icon: "upload",
      status: "coming-soon",
    },
    {
      title: "Экспорт проекта",
      description:
        "Экспортируй проект в MIDI (.mid) и WAV (.wav). Выбирай, какие дорожки включить.",
      icon: "download",
      status: "coming-soon",
    },
  ],
};
