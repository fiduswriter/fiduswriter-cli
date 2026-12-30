use clap::{Parser, Subcommand};

pub const PIPING_HELP: &str = r#"Piping:
  Use "-" as the input or output path to read from stdin or write to stdout.
  When "-" is used, the format must be given explicitly with --from or --to.

  Examples:
    pandoc -f markdown -t json input.md | fidusconvert --from pandoc --to fidus - output.fidus
    fidusconvert --from fidus --to pandoc input.fidus - | pandoc -f json -t markdown
    fidusconvert --from fidus --to docx input.fidus - > output.docx

  Status messages are written to stderr so they do not mix with piped output.
  Exporting to --to pandoc - emits the raw Pandoc JSON, not a zip archive."#;

#[derive(Parser, Debug)]
#[command(
    name = "fidusconvert",
    about = "Convert documents between Fidus Writer and other formats",
    disable_version_flag = true,
    after_help = PIPING_HELP
)]
pub struct Cli {
    #[command(subcommand)]
    pub command: Option<Commands>,

    /// Path to the input file, or '-' to read from stdin
    #[arg(value_name = "INPUT")]
    pub input: Option<String>,

    /// Path to the output file, or '-' to write to stdout
    #[arg(value_name = "OUTPUT")]
    pub output: Option<String>,

    /// Input format (fidus, docx, odt, latex, html, epub, jats, pandoc, tei, markdown, typst; auto-detected from extension if omitted)
    #[arg(long = "from", value_name = "format", global = true)]
    pub from: Option<String>,

    /// Output format (fidus, docx, odt, latex, html, epub, jats, pandoc, tei, markdown, typst; auto-detected from extension if omitted)
    #[arg(long = "to", value_name = "format", global = true)]
    pub to: Option<String>,

    /// Citation style ID from the citeproc-plus catalog (e.g. apa, chicago-author-date, ieee)
    #[arg(short = 's', long = "style", value_name = "style", global = true)]
    pub style: Option<String>,

    /// Custom DOCX template file
    #[arg(long = "docx-template", value_name = "path", global = true)]
    pub docx_template: Option<String>,

    /// Custom ODT template file
    #[arg(long = "odt-template", value_name = "path", global = true)]
    pub odt_template: Option<String>,

    /// JATS type: article, book-part-wrapper, book (default: "article")
    #[arg(long = "jats-type", value_name = "type", global = true)]
    pub jats_type: Option<String>,

    /// Math output for HTML/EPUB export: MathML (default) or SVG (default: "mathml")
    #[arg(long = "math-output", value_name = "mathml|svg", global = true)]
    pub math_output: Option<String>,

    /// How to handle tracked changes in HTML/EPUB/DOCX/ODT export: resolve (accept all, default) or include them in the output. Other formats always resolve tracked changes. (default: "resolve")
    #[arg(
        long = "tracked-changes",
        value_name = "resolve|include",
        global = true
    )]
    pub tracked_changes: Option<String>,

    /// output the version number
    #[arg(short = 'V', long = "version", global = true)]
    pub version: bool,
}

#[derive(Subcommand, Debug)]
pub enum Commands {
    /// Convert a document between formats
    Convert {
        /// Path to the input file, or '-' to read from stdin
        #[arg(value_name = "INPUT")]
        input: String,
        /// Path to the output file, or '-' to write to stdout
        #[arg(value_name = "OUTPUT")]
        output: String,
    },
    /// Display information about a .fidus file
    Info {
        /// Path to the .fidus file
        #[arg(value_name = "INPUT")]
        input: String,
    },
    /// Convert a Fidus Writer book (.fidusbook) between formats
    #[command(
        after_help = "Supported book formats: fidusbook (.fidusbook), docx (.docx), odt (.odt), latex (.latex.zip), html (.html.zip), epub (.epub), jats/BITS (.jats.zip)."
    )]
    Book {
        /// Path to the input .fidusbook file
        #[arg(value_name = "INPUT")]
        input: String,
        /// Path to the output file
        #[arg(value_name = "OUTPUT")]
        output: String,
    },
}
