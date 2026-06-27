# MelodyForge 🎵

> AI-генератор музыки — десктопное приложение на Next.js + Electron

**MelodyForge** — это интеллектуальный музыкальный генератор, который позволяет создавать мелодии, MIDI-композиции и вокальные партии с помощью искусственного интеллекта. Работает как нативное Windows-приложение.

---

## ✨ Возможности

- 🎹 **Piano Roll Editor** — визуальный редактор мелодий
- 🎼 **MIDI-генерация** — создание MIDI-композиций по описанию
- 🎤 **Вокальный генератор** — генерация вокальных партий
- 📥 **Экспорт MIDI** — сохранение в формате `.mid`
- 🔊 **Экспорт аудио** — сохранение в формате `.wav`
- 🎨 **Современный UI** — тёмная тема, адаптивный дизайн

## 🚀 Быстрый старт

### Запуск .exe (рекомендуется)

1. Скачайте последний релиз из [releases](https://github.com/pilat102/melodyforge-/releases)
2. Запустите `MelodyForge.exe`
3. Готово! 🎉

### Запуск из исходников

```bash
# Установка зависимостей
npm install

# Запуск в режиме разработки
npm run electron:dev

# Сборка .exe
npm run electron:build
```

## 🛠 Технологии

| Технология | Назначение |
|-----------|-----------|
| **Next.js 16** | Фреймворк (App Router, Server Components) |
| **Electron 42** | Десктопная оболочка |
| **React 19** | UI-библиотека |
| **Tailwind CSS 4** | Стилизация |
| **shadcn/ui** | Компоненты интерфейса |
| **lucide-react** | Иконки |
| **sonner** | Уведомления |
| **zod** | Валидация данных |
| **sharp** | Обработка изображений |

## 📁 Структура проекта

```
melodyforge/
├── app/                    # Next.js App Router
│   ├── api/               # API-роуты
│   │   ├── generate/      # Генерация музыки
│   │   ├── generate-vocal/ # Генерация вокала
│   │   ├── health/        # Health check
│   │   └── services/      # Управление сервисами
│   ├── layout.tsx         # Корневой layout
│   └── page.tsx           # Главная страница
├── components/             # React-компоненты
│   ├── ui/                # shadcn/ui компоненты
│   ├── piano-roll-editor.tsx
│   ├── midi-generator-form.tsx
│   ├── vocal-generator-form.tsx
│   └── ...
├── electron/               # Electron main process
│   ├── main.js            # Точка входа
│   └── preload.js         # Безопасный мост
├── lib/                    # Утилиты и бизнес-логика
│   ├── midi-generator.ts  # MIDI-генератор
│   ├── vocal-generator.ts # Вокальный генератор
│   ├── audio-export.ts    # Экспорт аудио
│   └── ...
├── public/                 # Статические файлы
└── package.json
```

## 🏗 Сборка .exe

```bash
# 1. Сборка Next.js standalone
npm run build

# 2. Сборка Electron (без asar, т.к. fork() не работает с asar)
npx electron-builder --win --dir

# 3. Копирование node_modules в resources/app/
robocopy .next\standalone\node_modules release\win-unpacked\resources\app\node_modules /E
```

> **Примечание:** `asar: false` обязателен, т.к. `child_process.fork()` не может запускать файлы из asar-архива.

## 📋 Системные требования

- **ОС:** Windows 10/11 (x64)
- **RAM:** от 4 ГБ
- **Диск:** от 500 МБ свободного места

## 📄 Лицензия

MIT