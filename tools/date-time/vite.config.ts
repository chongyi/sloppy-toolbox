import { defineToolConfig } from '@sloppy/plugin-build-kit'

export default {
  ...defineToolConfig(import.meta.url),
  publicDir: 'public',
}
