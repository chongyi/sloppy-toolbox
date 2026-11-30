import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
  return () => observer.disconnect()
}
/** Also works when the UI package is used outside the tool-host provider. */
export function useDocumentLanguage() {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang,
    () => 'en',
  )
}
