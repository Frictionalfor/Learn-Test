import type { WorkspaceRepository } from '../database/repositories/WorkspaceRepository'
import type {
  Workspace,
  WorkspaceStats,
  WorkspaceModelSettings,
  CreateWorkspaceDTO,
  UpdateWorkspaceDTO
} from '@shared/types/workspace'

export class WorkspaceService {
  constructor(private repo: WorkspaceRepository) {}

  list(): Workspace[] {
    return this.repo.list()
  }

  get(id: string): Workspace | null {
    return this.repo.get(id)
  }

  create(dto: CreateWorkspaceDTO): Workspace {
    if (!dto.name || !dto.name.trim()) {
      throw new Error('Workspace name cannot be empty')
    }
    return this.repo.create({
      name: dto.name.trim(),
      description: dto.description?.trim(),
      icon: dto.icon || 'folder',
      color: dto.color || '#3b82f6'
    })
  }

  update(id: string, dto: UpdateWorkspaceDTO): Workspace {
    return this.repo.update(id, dto)
  }

  delete(id: string): boolean {
    return this.repo.delete(id)
  }

  getStats(id: string): WorkspaceStats {
    return this.repo.getStats(id)
  }

  getModelSettings(id: string): WorkspaceModelSettings | null {
    return this.repo.getModelSettings(id)
  }

  updateModelSettings(settings: WorkspaceModelSettings): WorkspaceModelSettings {
    return this.repo.updateModelSettings(settings)
  }
}
