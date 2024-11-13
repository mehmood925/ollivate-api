const { CONSTANTS } = require('../src/constant/constant');
const { notifications } = require('../src/data/text/notifications');

async function fetchRecords(client, params) {
  const { table, column, value } = params;
  const query = `SELECT id, title, sort_order FROM ${table} WHERE ${column} = '${value}'`;
  const response = await client.query(query);
  return response.rows;
}

async function updateById(params) {
  const { client, id, array, table } = params;
  let columns = '';
  array.forEach((element) => {
    if (typeof element.value !== 'string')
      columns += `"${element.column}" = ${element.value}`;
    else columns += `"${element.column}" = '${element.value}'`;
  });
  const query = `UPDATE ${table} SET ${columns} WHERE id = ${id}`;
  const result = await client.query(query);
  return result;
}

const seedDomainOrder = async (params) => {
  const { client } = params;
  let domains = await fetchRecords(client, {
    table: 'tag',
    column: 'type',
    value: CONSTANTS.DOMAIN,
  });
  if (domains.length > 0) {
    let highestOrder = domains.sort((a, b) => b.sort_order - a.sort_order)[0]
      .sort_order;
    if (!highestOrder) highestOrder = 5;
    let domainsToBeUpdated = domains.filter(
      (record) => record.sort_order === null,
    );
    const fixedSortOrders = {
      'Basic Sciences': 1,
      'Equipment, Instrumentation and Technology': 2,
      'General Principles of Anesthesia': 3,
      'Anesthesia for Surgical Procedures and Special Populations': 4,
    };

    domainsToBeUpdated.forEach((record) => {
      if (fixedSortOrders[record.title] !== undefined) {
        record.sort_order = fixedSortOrders[record.title];
      }
    });

    const remainingRecords = domainsToBeUpdated
      .filter((record) => !record.sort_order)
      .sort((a, b) => a.id - b.id);

    let nextSortOrder = highestOrder + 1;
    remainingRecords.forEach((record) => {
      record.sort_order = nextSortOrder++;
    });

    for (let domain of domainsToBeUpdated) {
      await updateById({
        client,
        id: domain.id,
        array: [
          {
            column: 'sort_order',
            value: domain.sort_order,
          },
        ],
        table: 'tag',
      });
    }
  }
};

module.exports = { seedDomainOrder };
