alter table legacy.tbl_telemercadeo
  alter column guia type varchar(30) using guia::text,
  alter column "datosAdicionales" set default '',
  alter column parentesco set default 'TITULAR',
  alter column telemercadeo set default 1;

alter table legacy.tbl_telemercadeo_acciones
  alter column guia type varchar(30) using guia::text;
