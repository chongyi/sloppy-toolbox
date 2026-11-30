import type { UserConfigExport } from 'vite'

/**
 * 为独立发布的工具配置远程入口和资源路径。工具的 Vite 配置应传入自身的 `import.meta.url`，
 * 以便从同目录的 `tool.json` 读取工具 ID 和版本。
 */
export function defineToolConfig(configUrl: string): UserConfigExport

/**
 * 为宿主配置插件注册表。开发时将插件请求代理到各工具的 Vite 服务，构建时生成静态注册表。
 * @param configUrl 宿主 Vite 配置的 `import.meta.url`，用于定位应用根目录。
 */
export function defineHostConfig(configUrl: string): UserConfigExport
