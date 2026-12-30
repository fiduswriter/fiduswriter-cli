Name:           fidusconvert
Version:        %{version}
Release:        1
Summary:        Standalone Fidus Writer command-line document converter
License:        AGPL-3.0-or-later
URL:            https://fiduswriter.org
BuildArch:      %{arch}

Source0:        fidusconvert-%{version}.tar.gz

%description
fidusconvert converts between Fidus Writer (.fidus) documents and books
(.fidusbook) and formats including DOCX, ODT, LaTeX, HTML, EPUB, JATS/BITS,
TEI, Markdown, Typst, and Pandoc JSON.

This package embeds the QuickJS JavaScript interpreter and the
@fiduswriter/document conversion libraries, so it runs without Node.js.

%prep
%setup -q

%build
# Binary package staged by packaging/rpm/build.sh; nothing to compile here.

%install
rm -rf %{buildroot}
mkdir -p %{buildroot}%{_bindir} %{buildroot}%{_datadir}/doc/fidusconvert %{buildroot}%{_datadir}/licenses/fidusconvert
install -m755 fidusconvert %{buildroot}%{_bindir}/fidusconvert
install -m644 README.md %{buildroot}%{_datadir}/doc/fidusconvert/README.md
install -m644 INSTALL.md %{buildroot}%{_datadir}/doc/fidusconvert/INSTALL.md
install -m644 LICENSE %{buildroot}%{_datadir}/licenses/fidusconvert/LICENSE

%files
%{_bindir}/fidusconvert
%doc %{_datadir}/doc/fidusconvert/README.md
%doc %{_datadir}/doc/fidusconvert/INSTALL.md
%license %{_datadir}/licenses/fidusconvert/LICENSE

%changelog
* Wed Dec 30 2026 Johannes Wilm <mail@johanneswilm.org> - %{version}-1
- Standalone Rust CLI binary release
