import type { Design } from '@/graphics/model/design';
import type { DesignKind } from '@/graphics/templates/designKind';
import type { ThemeCreator } from '@/types/customTheme';

export type DesignSizeClass =
  | 'landscape'
  | 'portrait'
  | 'square'
  | 'story'
  | 'broadcast'
  | 'content';

/** A design published to the cloud; fillable fields are optional extras. */
export interface CloudDesign {
  _id: string;
  name: string;
  description?: string;
  userId: string;
  /** `false` = private: only in the owner's gallery, still reachable by link. */
  isPublic: boolean;
  likes: number;
  saves: number;
  duplicatesCount?: number;
  remixedFrom?: string;
  remixedFromName?: string;
  remixedFromUserId?: string;
  design: Design;
  /** Missing before 2027, from older app versions, and until it's backfilled. */
  kind?: DesignKind;
  /** The owner picked it for Community's first row. */
  pickedAt?: string;
  thumbnailUrl?: string;
  thumbnailKey?: string;
  assetKeys?: string[];
  canvasWidth: number;
  canvasHeight: number;
  autoSize: boolean;
  sizeClass: DesignSizeClass;
  hasScoreboard: boolean;
  hasStats: boolean;
  fieldsCount: number;
  createdAt: string;
  updatedAt: string;
  creator?: ThemeCreator;
}

export interface DesignListResponse {
  designs: CloudDesign[];
  total: number;
  page: number;
  totalPages: number;
}

export interface DesignState {
  likedIds: string[];
  savedIds: string[];
}
