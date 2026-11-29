# Дизайн-система

Приложение подключает `fonts.css` и `tokens.css` из `src/styles/app.css`. Компоненты используют переменные и общие классы `.button`, `.panel`, `.choice`, `.field`, `.notice` и `.status-tag`.

[Брендбук](../DESIGN.md) задаёт правила применения. [Витрину компонентов](http://127.0.0.1:4189/design-system/styleguide.html) можно открыть через локальный Vite. После изменения токенов обнови `tokens.json` командой `python .aidesign-work/designsystem.py export --root .`, запусти `npm run check` и посмотри экран на 390 и 1280 px.
