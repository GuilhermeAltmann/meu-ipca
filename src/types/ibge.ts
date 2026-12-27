/**
 * Raw JSON contracts for IBGE public APIs:
 * - Agregados API v3 (Table 7060 — IPCA)
 * - Localidades API v1 (States and Municipalities)
 */

export interface IbgeAggregateClassification {
  id: string;
  nome: string;
  categoria: Record<string, string>;
}

export interface IbgeAggregateLocalityLevel {
  id: string;
  nome: string;
}

export interface IbgeAggregateLocality {
  id: string;
  nivel: IbgeAggregateLocalityLevel;
  nome: string;
}

export interface IbgeAggregateSeriesItem {
  localidade: IbgeAggregateLocality;
  serie: Record<string, string | null>;
}

export interface IbgeAggregateResultItem {
  classificacoes: IbgeAggregateClassification[];
  series: IbgeAggregateSeriesItem[];
}

export interface IbgeAggregateVariableResponse {
  id: string;
  variavel: string;
  unidade: string;
  resultados: IbgeAggregateResultItem[];
}

export interface IbgePeriodResponse {
  id: string;
  literals: string[];
  modificacao?: string;
}

export interface IbgeRegionResponse {
  id: number;
  sigla: string;
  nome: string;
}

export interface IbgeStateResponse {
  id: number;
  sigla: string;
  nome: string;
  regiao?: IbgeRegionResponse;
}

export interface IbgeMunicipalityResponse {
  id: number;
  nome: string;
}
