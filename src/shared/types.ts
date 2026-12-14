export type DieType = 'd2' | 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100';

export type RollMode = 'virtual' | 'physical';

export type ExtraFaceRule = 'reroll' | 'wild';

export interface DieSpec {
  type: DieType;
  sides: number;
  name: string;
  shapeName: string;
}

export interface OptionItem {
  id: string;
  text: string;
  addedBy: string;
  addedByClientId: string;
  createdAt: number;
}

export interface RollOutcome {
  rollId: string;
  categoryId: string;
  dieType: DieType;
  dieSides: number;
  rolledNumber: number;
  mode: RollMode;
  status: 'option' | 'reroll' | 'wild';
  winningOptionId: string | null;
  winningOptionText: string | null;
  rolledAt: number;
  rolledBy: string;
}

export interface CategoryStep {
  id: string;
  name: string;
  options: OptionItem[];
  result: RollOutcome | null;
}

export interface Participant {
  clientId: string;
  name: string;
  isHost: boolean;
  connected: boolean;
}

export interface RoomState {
  code: string;
  title: string;
  categories: CategoryStep[];
  activeCategoryId: string;
  rollMode: RollMode;
  extraFaceRule: ExtraFaceRule;
  submissionsOpen: boolean;
  participants: Participant[];
  latestRoll: RollOutcome | null;
  createdAt: number;
  updatedAt: number;
}

export interface TemplateCategory {
  name: string;
  options: string[];
}

export interface RollTemplate {
  id: string;
  name: string;
  tagline: string;
  title: string;
  categoryCountLabel: string;
  categories: TemplateCategory[];
}

export interface CreateRoomRequest {
  hostName?: string;
  title?: string;
  categories?: Array<{ name: string; options: string[] }>;
  rollMode?: RollMode;
  extraFaceRule?: ExtraFaceRule;
}

export interface CreateRoomResponse {
  code: string;
  hostToken: string;
  clientId: string;
  state: RoomState;
}

export interface RoomLookupResponse {
  exists: boolean;
  code: string;
  title?: string;
  participantCount?: number;
  submissionsOpen?: boolean;
}

export type ClientMessage =
  | { type: 'ping' }
  | { type: 'add_option'; categoryId: string; text: string }
  | { type: 'delete_option'; categoryId: string; optionId: string }
  | { type: 'update_title'; title: string }
  | { type: 'set_submissions_open'; open: boolean }
  | { type: 'set_roll_mode'; mode: RollMode }
  | { type: 'set_extra_face_rule'; rule: ExtraFaceRule }
  | { type: 'add_category'; name: string }
  | { type: 'rename_category'; categoryId: string; name: string }
  | { type: 'remove_category'; categoryId: string }
  | { type: 'select_category'; categoryId: string }
  | { type: 'roll_virtual'; categoryId: string }
  | { type: 'submit_physical_roll'; categoryId: string; rolledNumber: number }
  | { type: 'clear_category_roll'; categoryId: string }
  | { type: 'reset_all_rolls' }
  | { type: 'load_template'; title: string; categories: TemplateCategory[] }
  | { type: 'end_party' };

export type ServerMessage =
  | {
      type: 'state';
      state: RoomState;
      you: { clientId: string; name: string; isHost: boolean };
    }
  | {
      type: 'roll_event';
      roll: RollOutcome;
      state: RoomState;
    }
  | {
      type: 'error';
      message: string;
    }
  | {
      type: 'party_ended';
      message: string;
    }
  | {
      type: 'pong';
    };
