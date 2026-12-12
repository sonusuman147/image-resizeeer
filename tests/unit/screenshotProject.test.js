import { it, expect } from 'vitest'
import { validateProject } from '../../src/utils/screenshotProject.js'
it('rejects external resources nested inside project groups', () => {
 const project = {version:1,file:{blob:{size:10}},canvas:{objects:[{type:'Group',objects:[{src:'https://example.com/private.png'}]}]}}
 expect(() => validateProject(project)).toThrow('external image')
})
it('permits an original source reference which restore replaces locally', () => {
 expect(validateProject({version:1,file:{blob:{size:10}},canvas:{objects:[{layerRole:'background',src:'blob:session'}]}})).toBeTruthy()
})
