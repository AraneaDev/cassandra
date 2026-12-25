import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'bun:test'

const dir = join(import.meta.dir, '../docs/images')

describe('the images in the manual', () => {
  it.each(readdirSync(dir).filter((name) => name.endsWith('.svg')))('%s pins its characters, so another font cannot push text out of its column', (name) => {
    const svg = readFileSync(join(dir, name), 'utf8')
    expect(svg).toContain('<tspan x="')
    expect(svg).not.toMatch(/<tspan (?!x=)/)
  })
})
