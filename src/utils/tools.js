import { Crop, FileImage, FileStack, FileText, Image, Layers, Maximize2, RotateCw, Paintbrush, ScanFace, Stamp } from 'lucide-react'

export const toolGroups = ['Image essentials', 'Creative tools', 'Documents']

export const tools = [
  { name: 'Resize', path: '/resize', description: 'Set custom dimensions or use a platform preset.', group: 'Image essentials', icon: Maximize2, available: true },
  { name: 'Compress', path: '/compress', description: 'Reduce file size for easier sharing.', group: 'Image essentials', icon: FileImage, available: true },
  { name: 'Crop', path: '/crop', description: 'Frame the part of your image that matters.', group: 'Image essentials', icon: Crop, available: true },
  { name: 'Rotate & Flip', path: '/rotate', description: 'Straighten, rotate, and mirror an image.', group: 'Image essentials', icon: RotateCw, available: true },
  { name: 'Convert', path: '/convert', description: 'Switch between popular image formats.', group: 'Image essentials', icon: Layers, available: true },
  { name: 'Batch Processing', path: '/batch', description: 'Prepare multiple images together.', group: 'Image essentials', icon: FileStack },
  { name: 'Background Remover', path: '/background-remover', description: 'Isolate your subject from its background.', group: 'Creative tools', icon: ScanFace },
  { name: 'Photo Editor', path: '/photo-editor', description: 'Fine-tune your photos.', group: 'Creative tools', icon: Paintbrush },
  { name: 'Watermark', path: '/watermark', description: 'Add a signature to your images.', group: 'Creative tools', icon: Stamp },
  { name: 'Image to PDF', path: '/image-to-pdf', description: 'Turn images into a PDF document.', group: 'Documents', icon: Image },
  { name: 'Document Tools', path: '/document-tools', description: 'Prepare documents for sharing.', group: 'Documents', icon: FileText },
]
