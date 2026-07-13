#![deny(clippy::print_stdout, clippy::dbg_macro)]

#[tokio::main]
async fn main() {
    if let Err(error) = back::run().await {
        tracing::error!(error = %error, "server exited with error");
        std::process::exit(1);
    }
}
