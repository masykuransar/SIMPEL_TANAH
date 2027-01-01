export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      _wm_migrations: {
        Row: {
          checksum: string | null;
          datatable: string;
          installed_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          checksum?: string | null;
          datatable: string;
          installed_at?: string;
          version: number;
        };
        Update: {
          checksum?: string | null;
          datatable?: string;
          installed_at?: string;
          version?: number;
        };
        Relationships: [];
      };
      document_verifications: {
        Row: {
          berkas_kode: string | null;
          code: string;
          doc_hash: string;
          draft_id: string | null;
          issued_at: string;
          masked_holder: string;
          owner_id: string | null;
          revoked_at: string | null;
          service_id: string;
          source: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          berkas_kode?: string | null;
          code: string;
          doc_hash: string;
          draft_id?: string | null;
          issued_at?: string;
          masked_holder: string;
          owner_id?: string | null;
          revoked_at?: string | null;
          service_id: string;
          source?: string;
          status?: string;
        };
        Update: {
          berkas_kode?: string | null;
          code?: string;
          doc_hash?: string;
          draft_id?: string | null;
          issued_at?: string;
          masked_holder?: string;
          owner_id?: string | null;
          revoked_at?: string | null;
          service_id?: string;
          source?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'document_verifications_draft_id_fkey';
            columns: ['draft_id'];
            isOneToOne: false;
            referencedRelation: 'drafts';
            referencedColumns: ['id'];
          },
        ];
      };
      drafts: {
        Row: {
          client_draft_key: string;
          client_updated_at: string | null;
          created_at: string;
          id: string;
          owner_id: string;
          payload: NonNullable<Json>;
          pertanahan_layanan_kode: string | null;
          scheme_id: string | null;
          service_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          client_draft_key?: string;
          client_updated_at?: string | null;
          created_at?: string;
          id?: string;
          owner_id?: string;
          payload: NonNullable<Json>;
          pertanahan_layanan_kode?: string | null;
          scheme_id?: string | null;
          service_id: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          client_draft_key?: string;
          client_updated_at?: string | null;
          created_at?: string;
          id?: string;
          owner_id?: string;
          payload?: NonNullable<Json>;
          pertanahan_layanan_kode?: string | null;
          scheme_id?: string | null;
          service_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string;
          id: string;
          org_name: string | null;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          full_name?: string;
          id: string;
          org_name?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          full_name?: string;
          id?: string;
          org_name?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      service_layanan_map: {
        Row: {
          created_at: string;
          layanan_kode: string;
          notes: string | null;
          service_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          layanan_kode: string;
          notes?: string | null;
          service_id: string;
        };
        Update: {
          created_at?: string;
          layanan_kode?: string;
          notes?: string | null;
          service_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
