import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Project, ProjectNode, TreeDirection } from '../types/project';
import { PROJECT_COLORS } from '../utils/project-utils';

export const PROJECTS_STORAGE_KEY = 'recupero-projects';

export interface ProjectInput {
  name: string;
  emoji: string;
  color: string;
}

export type ProjectNodeInput = Omit<ProjectNode, 'id' | 'createdAt' | 'unlockedAt' | 'canvas'>;

interface ProjectsStore {
  projects: Project[];
  addProject: (input: ProjectInput) => string;
  updateProject: (id: string, input: ProjectInput) => void;
  removeProject: (id: string) => void;
  /** Marks the project done at `at`, which archives it. */
  markProjectDone: (id: string, at: number) => void;
  reopenProject: (id: string) => void;
  setLayout: (id: string, layout: { direction?: TreeDirection; flipped?: boolean; mode?: Project['mode'] }) => void;
  addNode: (projectId: string, input: ProjectNodeInput) => string;
  updateNode: (projectId: string, nodeId: string, input: ProjectNodeInput) => void;
  /** Removes the node; its children take over its parents so the tree stays connected. */
  removeNode: (projectId: string, nodeId: string) => void;
  /** Marks nodes unlocked at `at`. Nodes already unlocked keep their date. */
  unlockNodes: (projectId: string, nodeIds: string[], at: number) => void;
  /** Locks a node again (only offered for nodes ticked by hand). */
  relockNode: (projectId: string, nodeId: string) => void;
  setNodeCanvasPosition: (projectId: string, nodeId: string, position: { x: number; y: number }) => void;
  /** Forgets every dragged spot, so the canvas falls back to the tree layout. */
  clearCanvasPositions: (projectId: string) => void;
}

const mapProject = (projects: Project[], id: string, update: (project: Project) => Project) =>
  projects.map(project => (project.id === id ? update(project) : project));

export const useProjectsStore = create<ProjectsStore>()(
  persist(
    set => ({
      projects: [],
      addProject: input => {
        const id = uuidv4();
        set(state => ({
          projects: [
            ...state.projects,
            {
              id,
              name: input.name,
              emoji: input.emoji,
              color: input.color || PROJECT_COLORS[0],
              createdAt: Date.now(),
              nodes: [],
            },
          ],
        }));
        return id;
      },
      updateProject: (id, input) =>
        set(state => ({
          projects: mapProject(state.projects, id, project => ({ ...project, ...input })),
        })),
      removeProject: id => set(state => ({ projects: state.projects.filter(project => project.id !== id) })),
      markProjectDone: (id, at) =>
        set(state => ({
          projects: mapProject(state.projects, id, project => ({ ...project, doneAt: at })),
        })),
      reopenProject: id =>
        set(state => ({
          projects: mapProject(state.projects, id, project => {
            const { doneAt: _doneAt, ...rest } = project;
            return rest;
          }),
        })),
      setLayout: (id, layout) =>
        set(state => ({
          projects: mapProject(state.projects, id, project => {
            const next: Project = { ...project };
            if (layout.direction) next.direction = layout.direction === 'down' ? undefined : layout.direction;
            if (layout.flipped !== undefined) next.flipped = layout.flipped ? true : undefined;
            if (layout.mode) next.mode = layout.mode === 'tree' ? undefined : layout.mode;
            return next;
          }),
        })),
      addNode: (projectId, input) => {
        const id = uuidv4();
        set(state => ({
          projects: mapProject(state.projects, projectId, project => ({
            ...project,
            nodes: [...project.nodes, { ...input, id, createdAt: Date.now() }],
          })),
        }));
        return id;
      },
      updateNode: (projectId, nodeId, input) =>
        set(state => ({
          projects: mapProject(state.projects, projectId, project => ({
            ...project,
            nodes: project.nodes.map(node =>
              node.id === nodeId
                ? {
                    ...input,
                    id: node.id,
                    createdAt: node.createdAt,
                    unlockedAt: node.unlockedAt,
                    canvas: node.canvas,
                  }
                : node,
            ),
          })),
        })),
      removeNode: (projectId, nodeId) =>
        set(state => ({
          projects: mapProject(state.projects, projectId, project => {
            const removed = project.nodes.find(node => node.id === nodeId);
            if (!removed) return project;
            return {
              ...project,
              nodes: project.nodes
                .filter(node => node.id !== nodeId)
                .map(node =>
                  node.parentIds.includes(nodeId)
                    ? {
                        ...node,
                        parentIds: [...new Set([...node.parentIds.filter(id => id !== nodeId), ...removed.parentIds])],
                      }
                    : node,
                ),
            };
          }),
        })),
      unlockNodes: (projectId, nodeIds, at) =>
        set(state => ({
          projects: mapProject(state.projects, projectId, project => ({
            ...project,
            nodes: project.nodes.map(node =>
              nodeIds.includes(node.id) && node.unlockedAt == null ? { ...node, unlockedAt: at } : node,
            ),
          })),
        })),
      relockNode: (projectId, nodeId) =>
        set(state => ({
          projects: mapProject(state.projects, projectId, project => ({
            ...project,
            nodes: project.nodes.map(node => {
              if (node.id !== nodeId) return node;
              const { unlockedAt: _unlockedAt, ...rest } = node;
              return rest;
            }),
          })),
        })),
      setNodeCanvasPosition: (projectId, nodeId, position) =>
        set(state => ({
          projects: mapProject(state.projects, projectId, project => ({
            ...project,
            nodes: project.nodes.map(node => (node.id === nodeId ? { ...node, canvas: position } : node)),
          })),
        })),
      clearCanvasPositions: projectId =>
        set(state => ({
          projects: mapProject(state.projects, projectId, project => ({
            ...project,
            nodes: project.nodes.map(({ canvas: _canvas, ...node }) => node),
          })),
        })),
    }),
    {
      name: PROJECTS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
