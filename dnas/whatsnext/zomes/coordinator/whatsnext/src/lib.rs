pub mod allocation;
pub mod frame;
pub mod item;
pub mod round;
pub mod score;
pub mod signals;
pub mod utils;

use hdk::prelude::*;

#[hdk_extern]
pub fn init(_: ()) -> ExternResult<InitCallbackResult> {
    let mut functions = HashSet::new();
    functions.insert((zome_info()?.name, FunctionName("recv_remote_signal".into())));
    create_cap_grant(CapGrantEntry::new_zome_call_grant(
        String::from("Receiving remote signals"),
        GrantConstraint::Unrestricted,
        GrantedFunctions::Listed(functions),
    ))?;
    Ok(InitCallbackResult::Pass)
}

#[hdk_extern]
pub fn ping(_: ()) -> ExternResult<String> {
    Ok("pong".to_string())
}
