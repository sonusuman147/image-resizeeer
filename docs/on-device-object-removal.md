# On-device object removal investigation

MediaPipe person segmentation produces a foreground mask. It has no image reconstruction stage. The manual brush can erase or restore pixels in that mask and composite the result over another background.

LaMa is a candidate for a separate experimental inpainting feature. Evaluate an ONNX export with ONNX Runtime Web, using WebGPU where available and WASM on supported devices. Confirm the model weights and their redistribution terms, test realistic mask sizes and memory use on phones, and measure CPU latency before shipping. Keep model downloads opt-in and supply only local image and mask inputs.

The current editor includes manual masking. Generative fill remains unimplemented.
