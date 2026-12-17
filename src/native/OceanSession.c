// macOS Codex exits when the private debugging pipe reaches EOF. This small
// helper lives only for that launch and lets the decoration UI quit first.
// It never writes commands, opens files or accepts connections. FD 0 is the
// lifetime of the menu app, FD 3 the child's output, and FD 4 the retained
// input end. Once both applications are gone, all three close automatically.
#include <unistd.h>
#include <errno.h>
#include <fcntl.h>

static void drain_until_eof(int descriptor) {
    unsigned char bytes[8192];
    for (;;) {
        ssize_t n = read(descriptor, bytes, sizeof(bytes));
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) break;
    }
}

int main(void) {
    if (fcntl(3, F_GETFD) == -1 || fcntl(4, F_GETFD) == -1) return 2;
    drain_until_eof(0);
    close(0);
    drain_until_eof(3);
    close(3);
    close(4);
    return 0;
}
