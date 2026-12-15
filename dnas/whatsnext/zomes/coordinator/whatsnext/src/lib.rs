pub mod frame;
pub mod item;
pub mod round;
pub mod utils;

use hdk::prelude::*;

#[hdk_extern]
pub fn ping(_: ()) -> ExternResult<String> {
    Ok("pong".to_string())
}
