// Content used in visible tool guides, route metadata, and static route HTML.
import { infoPages } from './infoPages.js'
export const SITE_URL = 'https://image-resizeeer.vercel.app'

export const seoPages = {
  '/': {
    title: 'PixelFit Studio | Private Image Tools in Your Browser',
    description: 'Resize, compress, crop, convert, and edit images in your browser. Explore private image and document tools with local processing and no account required.',
  },
  '/history': {
    title: 'Recent Tools and Local History | PixelFit Studio',
    description: 'Review recent PixelFit tools, saved settings, and processing history stored on this device. Clear local records or opt in to saved output copies.',
    noindex: true,
  },
  '/resize': {
    title: 'Image Resizer: Pixels, Percent and DPI | PixelFit Studio',
    description: 'Resize images by pixels, percentage, or physical units. Lock the aspect ratio, choose Fit or Fill, preview dimensions, and export locally.',
    intro: 'Set exact output dimensions while keeping the image proportionate. Use Fit to show the whole image, Fill to crop to a frame, or Stretch only when distortion is intended.',
    steps: ['Upload an image or paste it from your clipboard.', 'Choose pixels, percentage, or a physical unit with DPI, then enter dimensions or select a preset.', 'Compare the preview and download the result in your chosen format.'],
    faq: [['Will my image be stretched?', 'Fit and Fill preserve the aspect ratio. Stretch changes the proportions only when you select it.'], ['What does DPI change?', 'DPI converts physical dimensions into pixels. It does not add detail to a small source image.']],
  },
  '/compress': {
    title: 'Image Compressor with Target File Size | PixelFit Studio',
    description: 'Compress JPG, PNG, and WebP images by quality or target KB and MB. Compare sizes and previews, then download the result locally.',
    intro: 'Reduce image file size for sharing or application forms. A target size is a goal; the tool reports when the selected format and dimension limits cannot reach it.',
    steps: ['Upload an image.', 'Choose a quality level or target size and allow dimension reduction if needed.', 'Check the before and after sizes and preview before downloading.'],
    faq: [['Can every target size be reached?', 'No. Some images cannot fit a very small target without more dimension reduction or a different format.'], ['Is PNG quality adjustable?', 'PNG encoding is lossless here. Try WebP or JPG when a smaller lossy file is acceptable.']],
  },
  '/crop': {
    title: 'Image Cropper with Aspect Ratios | PixelFit Studio',
    description: 'Crop images with draggable boundaries, aspect ratio presets, zoom, and circular output. Preview and download a PNG or WebP locally.',
    intro: 'Choose the part of a photo to keep with a freeform or fixed ratio crop. Circular crops export with transparency in PNG or WebP.',
    steps: ['Upload an image and choose freeform, a ratio preset, or circular crop.', 'Drag the crop area, adjust its size, and use zoom or position controls.', 'Review the output dimensions and download the cropped image.'],
    faq: [['Does a circular crop include transparent corners?', 'Yes, when exported as PNG or WebP.'], ['Can I use a custom ratio?', 'Yes. Enter the width and height values for the ratio you need.']],
  },
  '/rotate': {
    title: 'Rotate, Straighten and Flip Images | PixelFit Studio',
    description: 'Rotate images by 90 degrees or a custom angle, straighten, flip, preview output dimensions, and download locally.',
    intro: 'Correct a tilted photo or mirror it horizontally or vertically. The output canvas expands for rotation so the image is not unexpectedly clipped.',
    steps: ['Upload an image.', 'Use 90-degree turns, a custom angle, or flip controls; undo or redo as needed.', 'Preview the output and download it in a supported format.'],
    faq: [['Will rotation cut off the corners?', 'The export canvas grows to fit a rotated image.'], ['Can I keep transparency?', 'PNG and WebP can preserve transparency; JPG uses a background color.']],
  },
  '/convert': {
    title: 'Image Format Converter: PNG, JPG and WebP | PixelFit Studio',
    description: 'Convert images to PNG, JPG, or WebP in your browser. Check format support, quality, transparency, and actual output type before download.',
    intro: 'Choose an output format that suits your use. The converter checks the encoded result and explains browser format limitations instead of changing only a file extension.',
    steps: ['Upload an image in a browser-supported input format.', 'Choose PNG, JPG, or WebP and set quality or transparency options where available.', 'Compare file sizes and download the verified output.'],
    faq: [['Can I convert HEIC or TIFF?', 'Only when the current browser can decode the input; unsupported formats are reported.'], ['Does JPG support transparency?', 'No. Transparent areas receive the selected background color.']],
  },
  '/batch': {
    title: 'Batch Image Resizer and Converter | PixelFit Studio',
    description: 'Process multiple images locally with batch resizing, compression, conversion, and renaming. Download files individually or as a ZIP.',
    intro: 'Apply shared settings to a group of images and override individual files when needed. Processing uses controlled concurrency to limit browser memory use.',
    steps: ['Add multiple images by browsing, dropping, or pasting.', 'Set shared size, format, quality, and naming options; adjust individual items if needed.', 'Process the batch and download each file or one ZIP archive.'],
    faq: [['Can I change the order?', 'Yes. Use the reorder controls beside each image.'], ['Are files uploaded?', 'No. Batch processing runs in this browser.']],
  },
  '/passport-photo': {
    title: 'Passport Photo Maker and Printable Sheets | PixelFit Studio',
    description: 'Prepare a photo with custom dimensions, DPI, crop, background, target file size, and printable sheets. Enter your own application requirements.',
    intro: 'Prepare a photo or multi-copy sheet using the dimensions from your application. Requirements vary, so check the official instructions before submitting.',
    steps: ['Upload a portrait and enter the required dimensions and DPI.', 'Position the crop, set the background and file size goal, and inspect the preview.', 'Download an image or a printable PDF sheet.'],
    faq: [['Is the result guaranteed to meet official rules?', 'No. Enter the requirements for your specific application and verify them with the issuing authority.'], ['Can I print multiple copies?', 'Yes. Arrange copies on a supported paper size and export a PDF.']],
  },
  '/background-remover': {
    title: 'On-Device Portrait Background Remover | PixelFit Studio',
    description: 'Remove or replace a portrait background on your device. Export transparency or a new background after an initial AI model download.',
    intro: 'Segment a person from the background using a model that runs on your device. The first use downloads model files; performance depends on your browser and hardware.',
    steps: ['Open the tool while online to load its model, then upload a portrait.', 'Remove the background and choose transparency, a color, or another image.', 'Compare the result and download a supported output format.'],
    faq: [['Does my photo leave my device?', 'No. Inference runs locally in your browser.'], ['Will it work offline?', 'After the model files have been downloaded and cached, supported browsers can run it offline.']],
  },
  '/photo-editor': {
    title: 'Browser Photo Editor and Filters | PixelFit Studio',
    description: 'Adjust brightness, contrast, color, exposure, sharpness, and blur in a browser photo editor. Compare, undo, and export locally.',
    intro: 'Fine-tune a photo with non-destructive adjustments. Your original remains unchanged until you export a new file.',
    steps: ['Upload a photo and choose a preset or individual adjustment.', 'Use zoom, before and after comparison, undo, or reset to review changes.', 'Export the edited image when it looks right.'],
    faq: [['Is the original modified?', 'No. Adjustments apply to the preview and exported copy.'], ['Can I undo edits?', 'Yes. Use undo and redo or reset all adjustments.']],
  },
  '/collage': {
    title: 'Image Collage and Merge Tool | PixelFit Studio',
    description: 'Combine images in horizontal, vertical, grid, or custom layouts. Adjust spacing, crops, positioning, and output dimensions locally.',
    intro: 'Build a single image from several files. Choose a strip, grid, or custom layout and position each image in its frame.',
    steps: ['Upload multiple images and arrange their order.', 'Choose a layout, crop mode, spacing, borders, and output size.', 'Inspect the preview and export the merged image.'],
    faq: [['Can I change individual crops?', 'Yes. Open each image’s crop and position controls.'], ['Can I export at high resolution?', 'Set the output pixel dimensions before export, within browser canvas limits.']],
  },
  '/watermark': {
    title: 'Text and Logo Image Watermark Tool | PixelFit Studio',
    description: 'Add a text or logo watermark to one image or a batch. Adjust opacity, position, rotation, and tiled patterns before local export.',
    intro: 'Place a custom mark over images without uploading them. Drag a single mark on the preview or repeat it as a tiled pattern.',
    steps: ['Upload one or more images and choose text or logo watermark.', 'Set appearance and drag the mark into position, or choose a tiled pattern.', 'Review the preview and download the marked files.'],
    faq: [['Can I watermark several images?', 'Yes. Add multiple images and process them together.'], ['Will output dimensions change?', 'Exports keep each source image’s pixel dimensions.']],
  },
  '/image-to-pdf': {
    title: 'Image to PDF Converter | PixelFit Studio',
    description: 'Turn multiple images into one PDF or separate PDFs. Choose page size, orientation, margins, placement, and compression locally.',
    intro: 'Arrange images into printable PDF pages with your chosen paper size and margins. Reorder or remove pages before exporting.',
    steps: ['Add images and reorder the page list.', 'Choose page size, orientation, margins, and Fit or Fill placement.', 'Download a combined PDF or separate PDF files.'],
    faq: [['Can I use A4 or Letter?', 'Yes. A4, A3, Letter, and custom sizes are available.'], ['Are documents uploaded?', 'No. The PDF is assembled in your browser.']],
  },
  '/metadata': {
    title: 'Image Metadata Viewer and Remover | PixelFit Studio',
    description: 'Inspect available EXIF, camera, GPS, DPI, and file metadata. Create and verify a clean PNG, JPG, or WebP export locally.',
    intro: 'Check what metadata is embedded in an image before sharing it. Re-encode a supported output and verify that sensitive metadata chunks are gone.',
    steps: ['Upload an image and inspect any available tags, timestamps, and location fields.', 'Choose a clean output format and quality where applicable.', 'Download the verified result and check its status message.'],
    faq: [['Is every metadata field always available?', 'No. The viewer shows only data present and readable in the uploaded file.'], ['Can I selectively keep EXIF tags?', 'No. The clean export re-encodes the image to remove embedded metadata together.']],
  },
  '/document-tools': {
    title: 'Photo, Signature and Document Image Tools | PixelFit Studio',
    description: 'Prepare application photos, signatures, and document images with exact dimensions, target size, joining, and user-entered requirement checks.',
    intro: 'Prepare photo and signature files for online forms using the dimensions and file limits you enter. Review the validation result against your application instructions.',
    steps: ['Select a document tool and upload the required image or images.', 'Enter the target dimensions, DPI, file size, or joining options.', 'Review the requirement checks and download the processed result.'],
    faq: [['Does this check every application rule?', 'No. It checks only the requirements you enter; always consult the official form.'], ['Are signatures uploaded?', 'No. Processing stays on your device.']],
  },
  ...Object.fromEntries(Object.entries(infoPages).map(([path, page]) => [path, { ...page, title: `${page.title} | PixelFit Studio` }])),
}
