import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'astro/zod'
import matter from 'gray-matter'
import { parseMarkdown, renderHtml } from './markdown.ts'
import { type Project, projectFrontmatter } from './project.ts'

// プロジェクトは、PROJECTS_DIR の直下に 1 つずつ置いた .md。slug はファイル名から .md を除いたもの
export async function loadProjects(dir: string): Promise<Project[]> {
  const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => !e.name.startsWith('.'))
  // 画像などを置いても出力されないので、黙って捨てずに止める
  const stray = entries.find((e) => !e.isFile() || !e.name.endsWith('.md'))
  if (stray)
    throw new Error(
      `${dir}: ${stray.name} は置けない。プロジェクトは ${dir}/<名前>.md のように、直下に .md を 1 つずつ置く`,
    )
  const projects = await Promise.all(entries.map((e) => parseProject(join(dir, e.name), e.name.slice(0, -3))))
  return projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}

async function parseProject(file: string, slug: string): Promise<Project> {
  const { data, content } = matter(await readFile(file, 'utf8'))
  const frontmatter = projectFrontmatter.safeParse(data)
  if (!frontmatter.success)
    throw new Error(`${file}: フロントマターが正しくない\n${z.prettifyError(frontmatter.error)}`)
  return {
    ...frontmatter.data,
    slug,
    html: await renderHtml(await parseMarkdown(content), file),
  }
}
