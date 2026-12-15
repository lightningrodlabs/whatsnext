use hdk::prelude::*;

use crate::utils::Versioned;

/// The records a write made. A signal carries them, so the receiver shows them
/// at once and does not wait for gossip. Every list can be left out.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct Changes {
    #[serde(default)]
    pub rounds: Vec<Versioned>,
    #[serde(default)]
    pub items: Vec<Versioned>,
    #[serde(default)]
    pub frames: Vec<Versioned>,
    #[serde(default)]
    pub scores: Vec<Record>,
    #[serde(default)]
    pub allocations: Vec<Record>,
}

/// One payload for every peer notification: what changed, and the new records.
/// The receiver still reads its own store afterwards, which confirms the records.
#[derive(Serialize, Deserialize, SerializedBytes, Debug, Clone)]
#[serde(tag = "type")]
pub enum WhatsnextSignal {
    RoundsChanged {
        #[serde(default)]
        changes: Changes,
    },
    RoundChanged {
        round: ActionHash,
        #[serde(default)]
        changes: Changes,
    },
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
