import { useRef, useState } from 'react'
import { defineTool, useHostUI } from '@sloppy/tools-dev-sdk'
import { Popover, Select, Slider, Switch, Textarea } from '@sloppy/ui-sdk'
import * as RawSelect from '@sloppy/ui-sdk/components/select'
import * as RawPopover from '@sloppy/ui-sdk/components/popover'

function RawLayers() {
  const [open, setOpen] = useState(false)
  const protectSelect = useRef(true)
  const protectPopover = useRef(true)
  return (
    <>
      <RawSelect.Select defaultValue="a">
        <RawSelect.SelectTrigger aria-label="Raw format">
          <RawSelect.SelectValue />
        </RawSelect.SelectTrigger>
        <RawSelect.SelectContent
          onEscapeKeyDown={event => {
            if (protectSelect.current) {
              event.preventDefault()
              protectSelect.current = false
            }
          }}
        >
          <RawSelect.SelectItem value="a">Raw option</RawSelect.SelectItem>
        </RawSelect.SelectContent>
      </RawSelect.Select>
      <RawPopover.Popover open={open} onOpenChange={setOpen}>
        <RawPopover.PopoverTrigger>Raw options</RawPopover.PopoverTrigger>
        <RawPopover.PopoverContent
          onEscapeKeyDown={event => {
            if (protectPopover.current) {
              event.preventDefault()
              protectPopover.current = false
            }
          }}
        >
          <button>Raw action</button>
        </RawPopover.PopoverContent>
      </RawPopover.Popover>
    </>
  )
}

function Controls() {
  const [choice, setChoice] = useState<string | number | undefined>()
  const { dialog } = useHostUI()
  return (
    <section className="tool-page">
      <Select<string | number>
        aria-label="Format"
        allowClear
        defaultValue={0}
        options={[
          { value: 0, label: 'Number zero' },
          { value: '0', label: 'String zero' },
          { value: '', label: 'Empty string' },
        ]}
        onChange={setChoice}
      />
      <output>{JSON.stringify(choice) ?? 'unset'}</output>
      <Slider range defaultValue={[2, 8]} min={0} max={10} thumbLabels={['Low', 'High']} />
      <Switch aria-label="Option" defaultChecked />
      <Textarea aria-label="Notes" autoSize={{ minRows: 1, maxRows: 3 }} />
      <button
        onClick={() =>
          void dialog.open({
            title: 'Modal controls',
            render: () => (
              <>
                <Select
                  aria-label="Nested format"
                  defaultValue="plain"
                  options={[
                    { label: 'Plain', value: 'plain' },
                    { label: 'Code', value: 'code' },
                  ]}
                />
                <Popover content={<button>Popup action</button>}>
                  <button>More options</button>
                </Popover>
                <RawLayers />
              </>
            ),
          })
        }
      >
        Open modal
      </button>
    </section>
  )
}
export default defineTool(Controls)
