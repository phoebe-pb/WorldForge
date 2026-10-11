import { LayoutDashboard } from "lucide-react";

export type View = "home" | "profile" | "worlds" | "world" | "notifications" | "settings" | "agent" | "graph" | "collaboration";
export type WorldRole = "owner" | "co_owner" | "editor" | "viewer";
export type WorldVisibility = "private" | "private_group" | "public_view" | "public_collaborate";
export type InvitationStatus = "pending" | "accepted" | "rejected";
export type EditorAccessRequestStatus = "pending" | "approved" | "rejected";
export type ProposalStatus = "pending" | "conflict" | "resolved" | "approved" | "rejected";

export type CurrentUser = {
  id: string;
  email: string;
  display_name: string;
  bio?: string;
  created_at?: string | null;
  /** Null when the user has no avatar; changes on every upload. */
  avatar_updated_at?: string | null;
};

export type UserActivityKind = "entity" | "relationship" | "proposal" | "forum_thread" | "forum_post";

export type UserActivity = {
  kind: UserActivityKind;
  action: string;
  title: string;
  world_id: string;
  world_name: string;
  occurred_at: string;
};

export type UserProfileSummary = {
  user: CurrentUser;
  stats: {
    owned_worlds: number;
    collaborations: number;
    contributions: number;
    forum_posts: number;
    proposals: number;
  };
  recent_activity: UserActivity[];
};

export type World = {
  id: string;
  name: string;
  description: string;
  cover_page_image_url?: string | null;
  /** Null when the world has no uploaded cover; changes on every upload. */
  cover_image_updated_at?: string | null;
  visibility: WorldVisibility;
  role?: WorldRole;
  is_member?: boolean;
  updated_at: string;
};

export type EntityType = {
  id: string;
  world_id: string;
  name: string;
  type_kind: "predefined" | "custom";
  description: string;
  field_schema: Record<string, {
    display_name: string;
    data_type: "text";
    required: boolean;
    display_order: number;
    options?: { placeholder?: string } | null;
  }>;
  color: string;
  display_size: number;
};

export type Entity = {
  display_image?: string | null;
  id: string;
  world_id: string;
  entity_type_id: string;
  name: string;
  summary: string;
  body: string;
  attributes: Record<string, unknown>;
  current_version: number;
  is_deleted?: boolean;
  created_by_name: string;
  created_at: string;
  updated_at: string;
};

export type EntityResource = {
  id: string;
  entity_id: string;
  resource_url: string;
  title?: string | null;
  caption?: string | null;
  original_filename?: string | null;
  mime_type?: string | null;
  file_size?: number | null;
  is_profile_image: boolean;
  display_order: number;
  created_at: string;
};

export type EntityVersion = {
  id: string;
  entity_id: string;
  version_no: number;
  snapshot: Record<string, unknown>;
  action_type: string;
  commit_source: string;
  rollback_target_version_id?: string | null;
  saved_by_name: string;
  saved_at: string;
};

export type WorldVersionChange = {
  id: string;
  target_type: "world" | "entity" | "relationship" | string;
  target_id: string;
  target_name: string;
  action_type: string;
  change_level: "structure" | "object" | "field" | "rollback";
  field_path?: string | null;
  before_snapshot?: Record<string, unknown> | null;
  after_snapshot?: Record<string, unknown> | null;
};

export type WorldVersion = {
  id: string;
  world_id: string;
  version_label: string;
  version_major: number;
  version_minor: number;
  version_patch: number;
  title: string;
  description: string;
  change_level: "structure" | "object" | "field" | "rollback";
  commit_source: string;
  submitted_by_name: string;
  approved_by_name: string;
  committed_by_name: string;
  committed_at: string;
  rollback_target_version_id?: string | null;
  changes: WorldVersionChange[];
};

export type EntityProposal = {
  id: string;
  world_id: string;
  target_type: "entity" | "relationship" | "image";
  entity_id?: string | null;
  entity_name: string;
  relationship_id?: string | null;
  relationship_label?: string | null;
  target_name?: string | null;
  submitted_by_name: string;
  action_type: string;
  base_version_no?: number | null;
  base_snapshot: Record<string, unknown>;
  current_snapshot?: Record<string, unknown> | null;
  proposed_snapshot: Record<string, unknown>;
  resolved_snapshot?: Record<string, unknown> | null;
  resolved_against_version_no?: number | null;
  changed_fields: string[];
  conflicting_fields: string[];
  status: ProposalStatus;
  reviewed_by_name?: string | null;
  submitted_at: string;
  reviewed_at?: string | null;
};

export type Relationship = {
  id: string;
  world_id: string;
  source_entity_id: string;
  target_entity_id: string;
  label: string;
  description: string;
  current_version: number;
  is_deleted?: boolean;
  created_at: string;
  updated_at: string;
};

export type RelationshipCreate = {
  world_id: string;
  source_entity_id: string;
  target_entity_id: string;
  label: string;
  description?: string;
};

export type RelationshipUpdate = {
  source_entity_id?: string;
  target_entity_id?: string;
  label?: string;
  description?: string;
};

export type GraphNode = {
  id: string;
  name: string;
  summary: string;
  entity_type_id: string;
  entity_type_name: string;
  color?: string;
  display_size?: number;
};

export type GraphEdge = {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  label: string;
  description: string;
};

export type WorldGraph = {
  world_id: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type ForumPost = {
  parent_post_id?: string | null;
  id: string;
  thread_id: string;
  content: string;
  author_id: string;
  author_name: string;
  author_avatar_url?: string | null;
  created_at: string;
  updated_at: string;
};

export type ForumThreadSummary = {
  id: string;
  world_id: string;
  title: string;
  category: string;
  visibility: "public" | "private";
  author_id: string;
  author_name: string;
  author_avatar_url?: string | null;
  created_at: string;
  updated_at: string;
  reply_count: number;
};

export type ForumThread = ForumThreadSummary & {
  posts: ForumPost[];
};

export type NavItem = {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
};

export type ApiClient = <T = unknown>(path: string, options?: RequestInit) => Promise<T>;
export type BinaryApiClient = (path: string, options?: RequestInit) => Promise<Blob>;

export type WorldAccess = {
  visibility: WorldVisibility;
  members: WorldMember[];
  viewer_emails: string[];
  editor_emails: string[];
  co_owner_emails: string[];
  pending_invitations: PendingInvitation[];
  invitations: PendingInvitation[];
};

export type RelationshipVersion = {
  id: string;
  relationship_id: string;
  version_no: number;
  snapshot: Record<string, unknown>;
  action_type: string;
  commit_source: string;
  rollback_target_version_id?: string | null;
  saved_by_name: string;
  saved_at: string;
};

export type WorldMember = {
  email: string;
  role: WorldRole;
};

export type UserSearchResult = {
  id: string;
  email: string;
  display_name: string;
};

export type WorldWorkspace = {
  entity_types: EntityType[];
  entities: Entity[];
};

export type PendingInvitation = {
  id: string;
  email: string;
  role: WorldRole;
  status: InvitationStatus;
  created_at: string;
};

export type Notification = {
  id: string;
  type: string;
  title: string;
  body: string;
  is_read: boolean;
  world_id?: string | null;
  invitation_id?: string | null;
  editor_request_id?: string | null;
  entity_proposal_id?: string | null;
  relationship_proposal_id?: string | null;
  created_at: string;
  proposal_status?: ProposalStatus | null;
  proposal_action?: string | null;
  proposal_target_type?: "entity" | "relationship" | null;
  proposal_target_name?: string | null;
  invitation_status?: InvitationStatus | null;
  invitation_role?: WorldRole | null;
  inviter_name?: string | null;
  request_status?: EditorAccessRequestStatus | null;
  requester_name?: string | null;
  requester_avatar_url?: string | null;
  requester_email?: string | null;
  requester_joined_at?: string | null;
  requester_world_count?: number | null;
  requester_collaboration_count?: number | null;
  request_message?: string | null;
  world_name?: string | null;
};
