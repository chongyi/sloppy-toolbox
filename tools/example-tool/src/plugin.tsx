import { useState } from 'react'
import { defineTool, useHost, type ToolPageProps } from '@sloppy/tools-dev-sdk'
import { Button, ToolHeader } from '@sloppy/ui-sdk'
import './tool.css'

function ExamplePage({ host }: ToolPageProps) {
  const { locale } = useHost(host)
  const [count, setCount] = useState(0)

  return (
    <section className="grid gap-4 p-8 text-foreground">
      <ToolHeader icon="example" title={locale === 'en' ? 'Example tool' : '示例工具'} />
      <p>
        {locale === 'en' ? 'Local count' : '本次计数'} · {count}
      </p>
      <Button onClick={() => setCount(value => value + 1)}>
        {locale === 'en' ? 'Add one' : '加一'}
      </Button>
    </section>
  )
}

export default defineTool({ pages: { '': ExamplePage } })
