alter table legacy.retorno_fisicos
  alter column guia type varchar(30) using guia::text;
