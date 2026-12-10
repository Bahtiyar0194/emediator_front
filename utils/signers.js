// Подписанты документа: кто подписывает за сторону и как его назвать коротко

// За сторону подписывает представитель, если он включён, иначе — сама сторона (как на сервере)
export const signerOf = (party) =>
  party?.data?.attorney?.includes === true && party.data.attorney.person
    ? party.data.attorney.person
    : party;

// «Иванов И.» — коротко, для перечня в статусе (полные ФИО — в карточках)
export const shortName = (person) =>
  [person?.last_name, person?.first_name ? `${person.first_name[0]}.` : ""].filter(Boolean).join(" ");

const NAMES_SHOWN = 2;

// Перечень подписантов сторон: по одному на человека (представитель за двоих — один раз);
// больше трёх — первые двое и «и ещё N» (andMore — функция перевода: count => текст)
export const signerNames = (parties, andMore) => {
  const seen = new Set();
  const names = [];

  for (const party of parties) {
    const person = signerOf(party);
    const id = person?.iin || shortName(person);
    if (!id || seen.has(id)) continue;

    seen.add(id);
    names.push(shortName(person));
  }

  if (names.length <= NAMES_SHOWN + 1) return names.join(", ");

  return `${names.slice(0, NAMES_SHOWN).join(", ")} ${andMore(names.length - NAMES_SHOWN)}`;
};
