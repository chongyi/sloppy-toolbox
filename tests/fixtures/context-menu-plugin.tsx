import { useState } from 'react'
import { defineTool, useHostUI, type ContextMenuAnchor } from '@sloppy/tools-dev-sdk'

function FileIcon() {
  return <svg viewBox="0 0 16 16" tabIndex={0}>
    <title>Document</title>
    <path fill="currentColor" d="M3 1h6l4 4v10H3z" />
  </svg>
}

function MenuControls() {
  const { contextMenu } = useHostUI()
  const [result, setResult] = useState('Ready')

  async function open(anchor: ContextMenuAnchor) {
    const id = await contextMenu.open({
      anchor,
      label: { 'zh-CN': '项目操作', en: 'Item actions' },
      items: [
        { id: 'open', label: 'Open', icon: FileIcon },
        { id: 'unavailable', label: 'Unavailable', disabled: true },
        { type: 'separator' },
        { type: 'submenu', label: 'More', items: [{ id: 'archive', label: 'Archive' }] },
      ],
    })
    setResult(id ?? 'Cancelled')
  }

  return <>
    <button onClick={event => void open(event.currentTarget)}>Actions</button>
    <output aria-label="Menu result">{result}</output>
    <button style={{ position: 'fixed', bottom: 0, right: 0, width: 260, height: 160 }}
      onContextMenu={event => {
        event.preventDefault()
        event.currentTarget.focus()
        void open({ x: event.clientX, y: event.clientY })
      }}>Right-click here</button>
  </>
}

function Page() {
  const { dialog } = useHostUI()
  return <>
    <MenuControls />
    <button onClick={() => void dialog.open({
      title: 'Editor',
      render: () => <MenuControls />,
    })}>Edit</button>
  </>
}

export default defineTool(Page)
