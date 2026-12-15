use hdk::prelude::*;

/// One payload for every peer notification. Each variant carries only hashes;
/// the receiver fetches the records itself.
#[derive(Serialize, Deserialize, SerializedBytes, Debug, Clone)]
#[serde(tag = "type")]
pub enum WhatsnextSignal {
    RoundsChanged,
    RoundChanged { round: ActionHash },
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct NotifyInput {
    pub peers: Vec<AgentPubKey>,
    pub signal: WhatsnextSignal,
}

#[hdk_extern]
pub fn notify_peers(input: NotifyInput) -> ExternResult<()> {
    let encoded = ExternIO::encode(input.signal)
        .map_err(|err| wasm_error!(WasmErrorInner::Guest(err.into())))?;
    send_remote_signal(encoded, input.peers)
}

#[hdk_extern]
pub fn recv_remote_signal(signal: ExternIO) -> ExternResult<()> {
    let payload: WhatsnextSignal = signal
        .decode()
        .map_err(|err| wasm_error!(WasmErrorInner::Guest(err.into())))?;
    emit_signal(payload)
}
