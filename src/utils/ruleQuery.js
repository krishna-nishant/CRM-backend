// Converts campaign segmentation rules into a MongoDB query for Customer.
//
// Rules are evaluated left to right: each rule after the first is joined to
// everything before it with its own conjunction (AND by default), so
// "A OR B AND C" means "(A OR B) AND C".
//
// lastVisit rules carry a number of days ("days since last visit"), so they
// are converted to date comparisons against the stored lastVisit date.

const ALLOWED_CONDITIONS = ['totalSpent', 'visits', 'lastVisit'];
const ALLOWED_OPERATORS = ['gt', 'lt', 'eq', 'between'];
const DAY_MS = 24 * 60 * 60 * 1000;

class RuleError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

function daysAgo(days) {
  return new Date(Date.now() - days * DAY_MS);
}

function buildCondition(rule) {
  if (!rule || typeof rule !== 'object') {
    throw new RuleError('Invalid rule');
  }

  const { condition, operator } = rule;
  if (!ALLOWED_CONDITIONS.includes(condition)) {
    throw new RuleError(`Invalid condition: ${condition}`);
  }
  if (!ALLOWED_OPERATORS.includes(operator)) {
    throw new RuleError(`Invalid operator: ${operator}`);
  }

  const value = Number(rule.value);
  if (rule.value === '' || rule.value === null || !Number.isFinite(value)) {
    throw new RuleError(`Invalid value for ${condition}`);
  }

  let low = value;
  let high = value;
  if (operator === 'between') {
    const value2 = Number(rule.value2);
    if (rule.value2 === '' || rule.value2 === null || !Number.isFinite(value2)) {
      throw new RuleError(`Invalid second value for ${condition}`);
    }
    low = Math.min(value, value2);
    high = Math.max(value, value2);
  }

  if (condition === 'lastVisit') {
    // More days since the last visit means an earlier lastVisit date.
    switch (operator) {
      case 'gt':
        return { lastVisit: { $lt: daysAgo(value) } };
      case 'lt':
        return { lastVisit: { $gt: daysAgo(value) } };
      case 'eq':
        return { lastVisit: { $lte: daysAgo(value), $gt: daysAgo(value + 1) } };
      case 'between':
        return { lastVisit: { $lte: daysAgo(low), $gte: daysAgo(high) } };
    }
  }

  switch (operator) {
    case 'gt':
      return { [condition]: { $gt: value } };
    case 'lt':
      return { [condition]: { $lt: value } };
    case 'eq':
      return { [condition]: value };
    case 'between':
      return { [condition]: { $gte: low, $lte: high } };
  }
}

// Returns a Customer query, or null when there are no rules.
function buildCustomerQuery(rules) {
  if (rules == null) return null;
  if (!Array.isArray(rules)) {
    throw new RuleError('Rules must be an array');
  }

  let query = null;
  for (const rule of rules) {
    const conditionQuery = buildCondition(rule);
    if (!query) {
      query = conditionQuery;
    } else if (rule.conjunction === 'OR') {
      query = { $or: [query, conditionQuery] };
    } else {
      query = { $and: [query, conditionQuery] };
    }
  }
  return query;
}

module.exports = { buildCustomerQuery, RuleError };
