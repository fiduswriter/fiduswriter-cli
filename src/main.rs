mod cli;
mod commands;
mod engine;
mod utils;

use clap::Parser;
use cli::{Cli, Commands};

use commands::convert::ConvertArgs;

fn main() {
    // Commander handles --version/-V before validating subcommand arguments
    // (e.g. `fidusconvert book --version` prints the version and exits).
    if std::env::args_os()
        .skip(1)
        .any(|arg| arg == "--version" || arg == "-V")
    {
        println!("{}", env!("CARGO_PKG_VERSION"));
        return;
    }

    let cli = Cli::parse();

    match &cli.command {
        Some(Commands::Info { input }) => {
            commands::info::run_info(input);
        }
        Some(Commands::Book { input, output }) => {
            commands::book::run_book(ConvertArgs {
                input,
                output,
                from: cli.from,
                to: cli.to,
                style: cli.style,
                docx_template: cli.docx_template,
                odt_template: cli.odt_template,
                jats_type: cli.jats_type,
                math_output: cli.math_output,
                tracked_changes: cli.tracked_changes,
            });
        }
        Some(Commands::Convert { input, output }) => {
            run_doc(input, output, &cli);
        }
        None => {
            let (Some(input), Some(output)) = (&cli.input, &cli.output) else {
                eprintln!(
                    "error: missing required argument '{}'\n\nFor more information, try '--help'.",
                    if cli.input.is_none() {
                        "input"
                    } else {
                        "output"
                    }
                );
                std::process::exit(1);
            };
            run_doc(input, output, &cli);
        }
    }
}

fn run_doc(input: &str, output: &str, cli: &Cli) {
    commands::convert::run_convert(ConvertArgs {
        input,
        output,
        from: cli.from.clone(),
        to: cli.to.clone(),
        style: cli.style.clone(),
        docx_template: cli.docx_template.clone(),
        odt_template: cli.odt_template.clone(),
        jats_type: cli.jats_type.clone(),
        math_output: cli.math_output.clone(),
        tracked_changes: cli.tracked_changes.clone(),
    });
}
