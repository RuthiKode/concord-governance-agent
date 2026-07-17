const bcrypt = require('bcryptjs');

// Pre-hash passwords at module load (one-time cost on startup)
const USERS = [
  {
    id:       'u1',
    username: 'ciso',
    password: bcrypt.hashSync('demo123', 10),
    role:     'CISO',
    name:     'Chief Information Security Officer'
  },
  {
    id:       'u2',
    username: 'finops-lead',
    password: bcrypt.hashSync('demo123', 10),
    role:     'FinOps Lead',
    name:     'Financial Operations Lead'
  },
  {
    id:       'u3',
    username: 'devops-lead',
    password: bcrypt.hashSync('demo123', 10),
    role:     'DevOps Lead',
    name:     'Development Operations Lead'
  },
  {
    id:       'u4',
    username: 'auditor',
    password: bcrypt.hashSync('demo123', 10),
    role:     'Auditor',
    name:     'Compliance Auditor'
  }
];

function findUser(username) {
  return USERS.find(u => u.username === username) || null;
}

module.exports = { findUser };
