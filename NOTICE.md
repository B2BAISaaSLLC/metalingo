# Происхождение материалов

- Авторская векторная сцена в assets/art/studio.svg описана путями SVG и анимацией CSS. Лицензия проекта [AGPLv3](LICENSE). В сцене нет встроенных растровых изображений, внешних шрифтов и сторонних персонажей.
- В assets/audio хранятся демонстрационные результаты синтеза с [Piper Hebrew Noa](https://huggingface.co/thewh1teagle/piper-he-noa) от thewh1teagle. Автор модели указал [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Оригинальные веса в репозитории отсутствуют. Фонемы подготовлены вручную, амплитуда WAV нормализована, для MP3 фрагменты объединены с паузами и перекодированы. Это синтетическая речь.
- Полный текст GNU AGPLv3 взят из [SPDX License List](https://github.com/spdx/license-list-data/blob/main/text/AGPL-3.0-only.txt).

В assets/speech хранятся синтетические MP3 на основе той же Noa (thewh1teagle, CC BY 4.0). Для каждого значения переданы фонемы с ударением, сигнал нормализован. Вариант с суффиксом -m обработан в Praat с изменением высоты и формант, чтобы передать более низкий голос Эйтана. Это производная одного голоса. Файлы в этой папке распространяются с атрибуцией по [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Встроенные шрифты Nunito и Noto Sans Hebrew получены из Fontsource. Применяется SIL Open Font License 1.1. См. [Nunito](assets/fonts/nunito-LICENSE) и [Noto Sans Hebrew](assets/fonts/noto-sans-hebrew-LICENSE). Исходные условия FSRS находятся в [тексте BSD 3-Clause](assets/fsrs-LICENSE).
