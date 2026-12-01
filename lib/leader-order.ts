export function normalizeExecutiveRole(role: string) {
  return role.trim()
    .replace(/\btresurer\b/gi, 'Treasurer')
    .replace(/\bfitst year\b/gi, 'First year')
    .replace(/^ass(?:istant)?\s+organi[sz](?:ing|ed)\s+secretary$/i, 'Assistant Organizing Secretary')
    .replace(/^organi[sz](?:ing|ed)\s+secretary$/i, 'Organizing Secretary')
    .replace(/\s+/g, ' ');
}

export function executiveRoleRank(role: string) {
  const value = normalizeExecutiveRole(role).toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  if (/chairperson|\bchair\b/.test(value) && !/vice/.test(value)) return 10;
  if (/vice/.test(value)) return 20;
  if (/secretary general/.test(value)) return 30;
  if (/treasurer|treasure/.test(value)) return 40;
  if (/assistant organizing|assistant organising|assistant organised|ass organizing|ass organising|ass organised/.test(value)) return 55;
  if (/organizing|organising|organised|organization/.test(value)) return 50;
  if (/academic|research/.test(value)) return 60;
  if (/partnership|engagement/.test(value)) return 70;
  if (/publicity|communication/.test(value)) return 80;
  if (/fourth year|year 4|4th year/.test(value)) return 90;
  if (/third year|year 3|3rd year/.test(value)) return 100;
  if (/second year|year 2|2nd year/.test(value)) return 110;
  if (/first year|fitst year|year 1|1st year/.test(value)) return 120;
  if (/class|\bcs\b|\bpcs\b|representative|rep/.test(value)) return 130;
  return 999;
}
