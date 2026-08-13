const test = require('brittle')
const DHT = require('../..')
const LegacyDHT = require('hyperdht-legacy')
const { swarm } = require('../helpers')

test('fast-open compatibility - legacy initiator and new responder', async function (t) {
  await compatible(t, LegacyDHT, DHT, false)
})

test('fast-open compatibility - new initiator and legacy responder', async function (t) {
  await compatible(t, DHT, LegacyDHT, true)
})

async function compatible(t, Initiator, Responder, coordinated) {
  const { bootstrap } = await swarm(t, 5)
  const responder = new Responder({ bootstrap, quickFirewall: false, ephemeral: true })
  const initiator = new Initiator({
    bootstrap,
    host: '127.0.0.1',
    quickFirewall: false,
    ephemeral: true
  })

  t.teardown(() => Promise.allSettled([responder.destroy(), initiator.destroy()]))

  let coordinatedPunching = false
  const server = responder.createServer({ shareLocalAddress: false }, function (socket) {
    socket.on('data', function (data) {
      socket.end(data)
    })
  })

  await server.listen()

  const socket = initiator.connect(server.publicKey, {
    localConnection: false,
    holepunch() {
      coordinatedPunching = true
      return true
    }
  })

  socket.end('ping')

  const data = await new Promise((resolve, reject) => {
    socket.once('data', resolve)
    socket.once('error', reject)
  })

  t.alike(data, Buffer.from('ping'))
  t.is(coordinatedPunching, coordinated)
}
