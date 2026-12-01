import type { ComponentPropsWithRef } from 'react'
import { cn } from '../lib/utils'
import './layout.css'

/** 工具内容区的页面容器。子元素可以按实际页面宽度使用 @container tool-page。 */
export function ToolPage({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div {...props} className={cn('tool-page ui-tool-page', className)} />
}

/** 按分配到的宽度从单栏展开，可独立用于页面、面板或弹窗。 */
export function ResponsiveGrid({
  columns = 2, className, ...props
}: ComponentPropsWithRef<'div'> & { columns?: 2 | 3 }) {
  return (
    <div className="ui-grid-container">
      <div {...props} data-columns={columns} className={cn('ui-responsive-grid', className)} />
    </div>
  )
}
