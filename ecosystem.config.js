const { execSync } = require('child_process')
const fs = require('fs')

const envFile = '/root/bluely/.env.production'
const envVars = {}
if (fs.existsSync(envFile)) {
  fs.readFileSync(envFile, 'utf8').split('\n').forEach(line => {
    const [k, ...v] = line.split('=')
    if (k && v.length) envVars[k.trim()] = v.join('=').trim()
  })
}

module.exports = {
  apps: [{
    name: 'bluely',
    script: 'node_modules/.bin/next',
    args: 'start -p 3000',
    cwd: '/root/bluely',
    env: {
      NODE_ENV: 'production',
      ...envVars,
    },
  }],
}
