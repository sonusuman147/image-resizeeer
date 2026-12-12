import { Crop, FileImage, FileStack, FileText, Image, Layers, Maximize2, RotateCw, Paintbrush, ScanFace, Stamp, ContactRound, FileSearch, LayoutGrid, ScanText, Files, Monitor } from 'lucide-react'

export const toolGroups = ['Image essentials', 'Creative tools', 'Documents']

export const tools = [
  { name: 'Resize', path: '/resize', description: 'Set custom dimensions or use a platform preset.', group: 'Image essentials', icon: Maximize2, available: true },
  { name: 'Compress', path: '/compress', description: 'Reduce file size for easier sharing.', group: 'Image essentials', icon: FileImage, available: true },
  { name: 'Crop', path: '/crop', description: 'Frame the part of your image that matters.', group: 'Image essentials', icon: Crop, available: true },
  { name: 'Rotate & Flip', path: '/rotate', description: 'Straighten, rotate, and mirror an image.', group: 'Image essentials', icon: RotateCw, available: true },
  { name: 'Convert', path: '/convert', description: 'Switch between popular image formats.', group: 'Image essentials', icon: Layers, available: true },
  { name: 'Batch Processing', path: '/batch', description: 'Prepare multiple images together.', group: 'Image essentials', icon: FileStack, available: true },
  { name: 'Passport Photo Maker', path: '/passport-photo', description: 'Prepare photos and printable sheets to your application requirements.', group: 'Creative tools', icon: ContactRound, available: true },
  { name: 'Background Remover', path: '/background-remover', description: 'Remove or replace the background in portraits on your device.', group: 'Creative tools', icon: ScanFace, available: true },
  { name: 'Photo Editor', path: '/photo-editor', description: 'Fine-tune photos with non-destructive adjustments and presets.', group: 'Creative tools', icon: Paintbrush, available: true },
  { name: 'Screenshot Editor', path: '/screenshot-editor', description: 'Capture, annotate, redact, beautify, and export screenshots with local smart suggestions.', group: 'Creative tools', icon: Monitor, available: true },
  { name: 'Collage & Merge', path: '/collage', description: 'Arrange images in strips, grids, or custom layouts.', group: 'Creative tools', icon: LayoutGrid, available: true },
  { name: 'Watermark', path: '/watermark', description: 'Add text or logo marks to one image or a batch.', group: 'Creative tools', icon: Stamp, available: true },
  { name: 'OCR Image to Text', path: '/ocr', description: 'Extract editable printed text from an image on your device.', group: 'Documents', icon: ScanText, available: true },
  { name: 'Image to PDF', path: '/image-to-pdf', description: 'Turn one or more images into printable PDFs.', group: 'Documents', icon: Image, available: true },
  { name: 'PDF Toolkit', path: '/pdf-tools', description: 'Merge, extract, rotate, split, and render PDF pages locally.', group: 'Documents', icon: Files, available: true },
  { name: 'Metadata Viewer & Remover', path: '/metadata', description: 'Inspect image details and verify a privacy-clean export.', group: 'Documents', icon: FileSearch, available: true },
  { name: 'Document Tools', path: '/document-tools', description: 'Prepare application photos, signatures, and document images.', group: 'Documents', icon: FileText, available: true },
]

export const toolSearchTerms = {
  '/resize': 'dimensions scale pixels resolution size',
  '/compress': 'shrink optimize smaller file kb megabytes',
  '/crop': 'trim cut aspect ratio',
  '/rotate': 'turn mirror flip straighten',
  '/convert': 'format jpg jpeg png webp avif',
  '/batch': 'bulk multiple images files',
  '/passport-photo': 'id visa headshot portrait',
  '/background-remover': 'remove background cutout transparent erase backdrop',
  '/photo-editor': 'edit adjust brightness contrast color',
  '/screenshot-editor': 'capture screen window tab screenshot paste import region annotate redaction privacy ocr assistant beautify effects project export',
  '/collage': 'combine merge layout grid',
  '/watermark': 'logo copyright stamp overlay',
  '/ocr': 'read scan recognize text optical character recognition hindi odia',
  '/image-to-pdf': 'document printable pdf',
  '/pdf-tools': 'pdf merge split extract rotate pages thumbnails compression optimize convert image',
  '/metadata': 'exif privacy gps location details',
  '/document-tools': 'signature application forms exam',
}

export const toolExamples = {
  '/resize': 'Example: fit a photo to 1080 × 1080 pixels.',
  '/compress': 'Example: make a photo easier to email.',
  '/crop': 'Example: frame a square profile picture.',
  '/rotate': 'Example: straighten a sideways scan.',
  '/convert': 'Example: save a PNG as a JPG.',
  '/batch': 'Example: prepare a folder of photos at once.',
  '/passport-photo': 'Example: arrange portraits on a printable sheet.',
  '/background-remover': 'Example: create a transparent portrait cutout.',
  '/photo-editor': 'Example: adjust brightness before exporting.',
  '/screenshot-editor': 'Example: capture a browser tab, redact private text, and export a framed PNG.',
  '/collage': 'Example: combine several images in a grid.',
  '/watermark': 'Example: add your logo to a photo.',
  '/ocr': 'Example: copy printed text from a photo.',
  '/image-to-pdf': 'Example: turn scanned pages into one PDF.',
  '/pdf-tools': 'Example: merge documents or extract selected pages.',
  '/metadata': 'Example: remove location details before sharing.',
  '/document-tools': 'Example: prepare a photo and signature.',
}
