export const REPOSITORY_URL = 'https://github.com/sonusuman147/image-resizeeer'
export const ISSUES_URL = `${REPOSITORY_URL}/issues`
export const NEW_ISSUE_URL = `${REPOSITORY_URL}/issues/new`

export const generalFaq = [
  ['Are my images uploaded to PixelFit?', 'No. Editing, conversion, and PDF creation run in your browser. The app downloads its code and, when requested, the background removal model. Opening the website still makes ordinary requests to its hosting provider.'],
  ['What is saved on my device?', 'Your theme choice, recent tools, filenames, non-text settings, and processing times are stored in localStorage. Original uploads are not stored by default. You can opt in to saved outputs from History, or explicitly save an editable screenshot project containing the original image from Screenshot Editor History.'],
  ['Can I use the tools offline?', 'After the app has loaded and its service worker has cached the app shell, supported tools can work offline. Background removal also needs a one-time model download. Browser storage can be cleared or evicted, so offline availability is not guaranteed forever.'],
  ['Which formats are supported?', 'Most image exports use PNG, JPG, or WebP. The converter offers AVIF export only when the browser passes an encoding check. Some input formats, including HEIC and TIFF, depend on browser decoding support. PDF and ZIP downloads are available in their respective tools. Each upload control lists its own accepted formats and limits.'],
  ['Why did my target file size fail?', 'Image content, output dimensions, format, and quality limits affect the smallest possible file. Try lower dimensions, a different format, or a less restrictive quality setting.'],
  ['How do I remove local history?', 'Open History to clear processing records, presets, favorites, and saved outputs. Open Screenshot Editor History to delete saved screenshot projects. You can also clear this site’s browser data to remove caches and preferences.'],
  ['How do I report a problem?', 'Open a GitHub issue with the tool name, browser, steps to reproduce, and the error message. Do not attach private photos, signatures, or documents to a public issue.'],
]

export const infoPages = {
  '/about': {
    title: 'About PixelFit Studio',
    description: 'Learn what PixelFit Studio does, how its browser-based image tools work, and where to find the open GitHub project.',
    intro: 'PixelFit Studio is a collection of browser-based image and document tools. The project is available on GitHub; this page does not represent a company or a support organization.',
    sections: [
      { heading: 'What the studio does', paragraphs: ['Resize, compress, crop, convert, edit, combine, and export images using tools that run in your browser. The available tools are listed in the directory, with controls and limitations shown on each page.'] },
      { heading: 'How processing works', paragraphs: ['Your selected image files are read locally for processing. Image pixels, signatures, and documents are not uploaded to a PixelFit processing server. The site still downloads application files, fonts, and the optional background removal model from web servers.'] },
      { heading: 'Open project', paragraphs: ['The source code and issue tracker are available on GitHub. You can review the implementation, report defects, or suggest improvements there.'] },
    ],
  },
  '/contact': {
    title: 'Contact and Feedback',
    description: 'Report a PixelFit Studio bug, request help, or share feedback through the public GitHub repository and issue tracker.',
    intro: 'The project uses GitHub for public bug reports, help requests, and product feedback. There is no published email address or private support channel in this app.',
    sections: [
      { heading: 'Report a bug', paragraphs: ['Search existing issues first. If the problem is new, include the tool name, browser and version, what you expected, what happened, and steps to reproduce it. Redact filenames and personal details when needed.'] },
      { heading: 'Suggest an improvement', paragraphs: ['Open a new issue with a clear title and explain the task you want to complete. Feedback is visible publicly on GitHub.'] },
      { heading: 'Keep sensitive files private', paragraphs: ['Do not attach passport photos, signatures, IDs, private documents, or image metadata to a public issue. You can describe the problem using a sample image you are comfortable sharing.'] },
    ],
  },
  '/privacy': {
    title: 'Privacy Policy',
    description: 'Read how PixelFit Studio handles image files, local history, optional saved outputs, offline caches, and website requests.',
    intro: 'PixelFit Studio processes uploaded files in your browser. This policy describes the current app behavior and the data stored on your device.',
    sections: [
      { heading: 'Files you open', paragraphs: ['Images and documents selected for editing are processed on your device. The app does not upload their contents to a PixelFit processing server. Files normally remain in browser memory only during a session. An explicitly saved Screenshot Editor project is an exception and includes its original image in local browser storage.'], },
      { heading: 'Local history and preferences', paragraphs: ['The theme choice is saved in localStorage. Recent tool visits, source and output filenames, selected non-text settings, output details, and processing timestamps are also saved in localStorage. These records stay in this browser and can be cleared from History. Saving a preset or favorite also stores it locally.'], },
      { heading: 'Optional saved image outputs', paragraphs: ['Original uploads are not retained by default. If you explicitly enable image storage on the History page, downloaded image outputs up to 10 MB may be copied into IndexedDB on your device. PDFs and ZIP files are not saved there. Turning the option off or clearing all local data removes those saved copies.'], },
      { heading: 'Optional screenshot projects', paragraphs: ['Screenshot Editor history is kept in memory by default. Choosing Save project locally stores the original screenshot, editable objects, and editor settings in a separate IndexedDB database. Autosave works only after you enable it for a saved project. Downloading a .pixelproj file creates a copy on your device. Delete individual projects or all projects in the Screenshot Editor History tab. Custom local fonts and beautifier background images are not embedded in project presets.'], },
      { heading: 'Offline storage', paragraphs: ['The service worker caches application assets so supported tools can open offline after an initial visit. Background removal downloads model and runtime files when first used; these may then be cached for offline use. Private uploaded images are not added to the service worker cache. Browser storage may be cleared or evicted by your browser.'], },
      { heading: 'Website requests and external services', paragraphs: ['Opening the website requests the app from its hosting provider and loads typography from Google Fonts. Background removal downloads model files from the site when needed. If you explicitly request optional local screenshot translation, a supported browser may download its own language model. Those network providers may receive ordinary request data such as your IP address; PixelFit does not send screenshot pixels to a translation service. The app has no account system, analytics script, or image-upload API. Following GitHub links leaves PixelFit Studio and is subject to GitHub’s policies.'], },
      { heading: 'Your controls', paragraphs: ['Use History to clear local records, saved workflows, and saved image outputs. Use Screenshot Editor History to delete saved screenshot projects. Browser settings can remove localStorage, IndexedDB, service worker caches, and other site data. You can use the app without saving images or projects.'], },
    ],
  },
  '/terms': {
    title: 'Terms of Use',
    description: 'Review practical terms for using PixelFit Studio image and document tools, including output checks and browser limitations.',
    intro: 'These terms describe the use of the current PixelFit Studio website. They do not create a claim that any edited file meets an official application standard.',
    sections: [
      { heading: 'Use of the tools', paragraphs: ['Use the tools with files you have permission to edit. You are responsible for the content you process and for checking exported files before sharing or submitting them.'] },
      { heading: 'Output and requirements', paragraphs: ['Browser support, memory, source quality, and selected settings affect results. Target file sizes and AI background removal may not always meet your goal. Passport and application tools validate only the requirements you enter; consult the official instructions for your use case.'] },
      { heading: 'Availability', paragraphs: ['The website, tools, and offline caches may change or be unavailable. Keep your own copies of important originals and exports. Local browser storage can be cleared or evicted.'] },
      { heading: 'Project and feedback', paragraphs: ['The source repository and public issue tracker are linked below. Do not post sensitive personal files in public feedback. Any third-party site you open, including GitHub, has its own terms.'] },
    ],
  },
  '/faq': {
    title: 'Frequently Asked Questions',
    description: 'Answers about PixelFit Studio privacy, offline use, image formats, local storage, target sizes, and support.',
    intro: 'Quick answers about using PixelFit Studio. Each tool page also explains its own controls and limits.',
    faq: generalFaq,
  },
  '/help': {
    title: 'Help and Support',
    description: 'Search help for every PixelFit Studio tool and find guidance on uploads, formats, privacy, offline use, and troubleshooting.',
    intro: 'Search instructions and common questions for all available image and document tools. Open a tool guide for the full workflow.',
    sections: [
      { heading: 'Getting started', paragraphs: ['Choose a tool, select an image, adjust its settings, preview the result, and download the output. Each tool lists its accepted files and any browser-dependent features.'] },
      { heading: 'Troubleshooting', paragraphs: ['If a file is rejected, check its actual format and size against the upload control. If an export fails, try a smaller image or a supported output format. For background removal, allow the first model download to complete while online. Encrypted PDFs must be unlocked in a trusted reader before use. OCR may miss handwriting or low-quality scans. For a failed workflow job, inspect the error beside each file and retry unfinished files.'] },
    ],
  },
}
