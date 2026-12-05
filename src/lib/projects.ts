import { getCollection } from 'astro:content'
import type { Project } from '../../lib/content/project.ts'

export async function getProjects(): Promise<Project[]> {
  const entries = await getCollection('projects')
  return entries.map((e) => e.data).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}
