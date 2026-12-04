import type {
  Club,
  KitColors,
  MatchResult,
  Player,
  Tactic,
} from "@futballion/shared";

type JoinClub = Pick<Club, "name" | "crest"> & {
  short_name: string;
  kits: { home: KitColors; away?: KitColors };
};

/** İstemci hata raporu (src/lib/error-report.ts → ClientErrorReport). */
type ClientErrorReportJson = { [key: string]: string | number | null };

type JoinPlayer = Pick<Player, "position" | "age" | "appearance" | "attributes"> & {
  first_name: string;
  last_name: string;
  shirt_number: number;
};

export type Database = {
  public: {
    Tables: {
      clubs: {
        Row: {
          budget: number;
          created_at: string;
          crest: Club["crest"];
          facilities: Club["facilities"];
          id: string;
          kits: Club["kits"];
          league_id: string;
          manager_id: string | null;
          name: string;
          short_name: string;
          world_id: string;
        };
        Insert: {
          budget?: number;
          created_at?: string;
          crest: Club["crest"];
          facilities: Club["facilities"];
          id?: string;
          kits: Club["kits"];
          league_id: string;
          manager_id?: string | null;
          name: string;
          short_name: string;
          world_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["clubs"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "clubs_league_id_fkey";
            columns: ["league_id"];
            isOneToOne: false;
            referencedRelation: "leagues";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "clubs_manager_id_fkey";
            columns: ["manager_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "clubs_world_id_fkey";
            columns: ["world_id"];
            isOneToOne: false;
            referencedRelation: "worlds";
            referencedColumns: ["id"];
          },
        ];
      };
      fixtures: {
        Row: {
          away_club_id: string;
          home_club_id: string;
          id: string;
          kickoff_at: string;
          league_id: string;
          /** Sunucunun maçı oynadığı an; canlı yayın buradan başlar. */
          played_at: string | null;
          result: MatchResult | null;
          round: number;
          season: number;
          /** Maç başlayana kadar null; üyeler bu sütunu okuyamaz (adil oyun). */
          seed: number | null;
        };
        Insert: {
          away_club_id: string;
          home_club_id: string;
          id?: string;
          kickoff_at: string;
          league_id: string;
          played_at?: string | null;
          result?: MatchResult | null;
          round: number;
          season: number;
          seed?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["fixtures"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "fixtures_away_club_id_fkey";
            columns: ["away_club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fixtures_home_club_id_fkey";
            columns: ["home_club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fixtures_league_id_fkey";
            columns: ["league_id"];
            isOneToOne: false;
            referencedRelation: "leagues";
            referencedColumns: ["id"];
          },
        ];
      };
      leagues: {
        Row: {
          active: boolean;
          id: string;
          name: string;
          tier: number;
          world_id: string;
        };
        Insert: {
          active?: boolean;
          id?: string;
          name: string;
          tier: number;
          world_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["leagues"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "leagues_world_id_fkey";
            columns: ["world_id"];
            isOneToOne: false;
            referencedRelation: "worlds";
            referencedColumns: ["id"];
          },
        ];
      };
      players: {
        Row: {
          age: number;
          appearance: Player["appearance"];
          attributes: Player["attributes"];
          club_id: string;
          condition: number;
          contract_years: number;
          created_at: string;
          first_name: string;
          id: string;
          injury: Player["injury"];
          last_name: string;
          morale: number;
          position: string;
          salary: number;
          shirt_number: number;
          suspension_matches: number;
          yellow_cards: number;
        };
        Insert: {
          age: number;
          appearance: Player["appearance"];
          attributes: Player["attributes"];
          club_id: string;
          condition?: number;
          contract_years?: number;
          created_at?: string;
          first_name: string;
          id?: string;
          injury?: Player["injury"];
          last_name: string;
          morale?: number;
          position: string;
          /** Ayrıntılı rol (migration 20261201120000). Verilmezse veritabanı position'dan varsayılanı yazar. */
          role?: string;
          salary?: number;
          shirt_number: number;
          suspension_matches?: number;
          yellow_cards?: number;
        };
        Update: Partial<Database["public"]["Tables"]["players"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "players_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          last_active_at: string;
        };
        Insert: {
          created_at?: string;
          display_name: string;
          id: string;
          last_active_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      tactics: {
        Row: {
          club_id: string;
          formation: string;
          instructions: Tactic["instructions"];
          starting_eleven: string[];
          substitutes: string[];
          updated_at: string;
        };
        Insert: {
          club_id: string;
          formation?: string;
          instructions?: Tactic["instructions"];
          starting_eleven?: string[];
          substitutes?: string[];
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tactics"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "tactics_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      worlds: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          invite_code: string;
          name: string;
          season_number: number;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invite_code: string;
          name: string;
          season_number?: number;
        };
        Update: Partial<Database["public"]["Tables"]["worlds"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "worlds_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      /** #473 Gençlik akademisi yetiştirmeleri; yazma yalnızca RPC ile. */
      youth_trainings: {
        Row: {
          attribute_value: number;
          club_id: string;
          completes_at: string;
          finished_at: string | null;
          id: string;
          level_at_start: number;
          player_id: string | null;
          role: string;
          starts_at: string;
          status: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "youth_trainings_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "youth_trainings_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      /** Üyelerin göreceği fikstür: seed yok, sonuç maç yayını bitince (başlama + 90 dk) görünür. */
      member_fixtures: {
        Row: {
          away_club_id: string;
          home_club_id: string;
          id: string;
          kickoff_at: string;
          league_id: string;
          result: MatchResult | null;
          round: number;
          season: number;
          /** league: lig, friendly: dostluk (0. hafta), cup: kupa (1–4. tur). */
          kind?: "league" | "friendly" | "cup";
        };
        Relationships: [];
      };
    };
    Functions: {
      add_world_league: {
        Args: { p_world: string };
        Returns: string;
      };
      next_season_leagues: {
        Args: { p_world: string; p_season: number };
        Returns: { club_id: string; league_id: string }[];
      };
      ensure_season_cups: {
        Args: { p_world: string };
        Returns: number;
      };
      start_next_season: {
        Args: { p_world: string; p_season: number; p_fixtures: unknown };
        Returns: number;
      };
      create_world: {
        Args: { p_name: string };
        Returns: string;
      };
      is_club_manager: {
        Args: { target_club: string };
        Returns: boolean;
      };
      is_world_member: {
        Args: { target_world: string };
        Returns: boolean;
      };
      join_world: {
        Args: { p_club: JoinClub; p_invite_code: string; p_players: JoinPlayer[] };
        Returns: string;
      };
      start_youth_training: {
        Args: { p_club: string; p_role: string };
        Returns: string;
      };
      /** GEL-13 (#316): kişisel veri içermeyen istemci hata raporu; sunucuda hız sınırı. */
      report_client_error: {
        Args: { report: ClientErrorReportJson };
        Returns: boolean;
      };
      /** GEL-13 (#316): yalnızca yönetici; son 7 günün en sık 20 hatası. */
      client_error_summary: {
        Args: Record<PropertyKey, never>;
        Returns: {
          kind: string; message: string; browser: string; os: string; renderer: string;
          occurrences: number; last_seen: string;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
