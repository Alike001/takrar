# quran-asr-tiny

The Quran listener Takrar runs on its server: a 16M-parameter Conformer-CTC
model trained on Quran recitation, by Abdeladim Fadheli.

- Source: https://huggingface.co/Abdou/quran-asr-tiny (`model.int8.onnx`)
- Licence: MIT (see LICENSE)
- Paper: Small Conformer-CTC Models for On-Device Quranic Recitation Recognition, https://doi.org/10.5281/zenodo.23761691

It writes the letters it hears (no harakat). Takrar compares them with the ayah.
