// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title LoopRing: one theme, twelve people, one photo each.
/// @notice The 12th photo closes a loop for good, in the same transaction.
///         No tokens, no payments, no owner powers over what is recorded.
///         The curator can only flag a photo so that the website stops showing it.
contract LoopRing {
    struct Shot { address author; string cid; string caption; uint64 at; }
    struct Loop { address starter; string theme; string title; string story; uint64 at; bool closed; }

    uint8 public constant SIZE = 12;
    uint256 public constant MAX_THEME = 60;
    uint256 public constant MAX_CAPTION = 60;
    uint256 public constant MAX_TITLE = 40;
    uint256 public constant MAX_STORY = 400;
    uint256 public constant MAX_CID = 100;

    address public immutable curator;
    uint256 public shotsAdded;
    uint256 public ringsClosed;

    Loop[] public loops;
    mapping(uint256 => Shot[]) private shots;
    mapping(uint256 => mapping(address => bool)) public joined;
    /// @notice Bit (spot - 1) is set while the photo in that spot is hidden from the site.
    mapping(uint256 => uint16) public hiddenMask;

    event Started(uint256 indexed id, address indexed starter, string theme);
    event ShotAdded(uint256 indexed id, address indexed author, uint8 spot);
    event Closed(uint256 indexed id);
    event Titled(uint256 indexed id, string title);
    event Hidden(uint256 indexed id, uint8 spot, bool on);

    error NoSuchLoop();
    error LoopClosed();
    error LoopStillOpen();
    error AlreadyJoined();
    error AlreadyTitled();
    error NotStarter();
    error NotCurator();
    error NoSuchSpot();
    error BadText();

    constructor() { curator = msg.sender; }

    modifier exists(uint256 id) {
        if (id >= loops.length) revert NoSuchLoop();
        _;
    }

    function start(string calldata theme) external returns (uint256 id) {
        _check(theme, MAX_THEME);
        id = loops.length;
        loops.push(Loop(msg.sender, theme, "", "", uint64(block.timestamp), false));
        emit Started(id, msg.sender, theme);
    }

    function addShot(uint256 id, string calldata cid, string calldata caption) external exists(id) {
        Loop storage l = loops[id];
        if (l.closed) revert LoopClosed();
        if (joined[id][msg.sender]) revert AlreadyJoined();
        _check(cid, MAX_CID);
        _check(caption, MAX_CAPTION);

        joined[id][msg.sender] = true;
        shots[id].push(Shot(msg.sender, cid, caption, uint64(block.timestamp)));
        unchecked { ++shotsAdded; }

        uint8 spot = uint8(shots[id].length);
        emit ShotAdded(id, msg.sender, spot);
        if (spot == SIZE) {
            l.closed = true;
            unchecked { ++ringsClosed; }
            emit Closed(id);
        }
    }

    function setTitle(uint256 id, string calldata title, string calldata story) external exists(id) {
        Loop storage l = loops[id];
        if (msg.sender != l.starter) revert NotStarter();
        if (!l.closed) revert LoopStillOpen();
        if (bytes(l.title).length != 0) revert AlreadyTitled();
        _check(title, MAX_TITLE);
        _check(story, MAX_STORY);
        l.title = title;
        l.story = story;
        emit Titled(id, title);
    }

    /// @param spot 1 to 12, as shown on the site.
    function hide(uint256 id, uint8 spot, bool on) external exists(id) {
        if (msg.sender != curator) revert NotCurator();
        if (spot == 0 || spot > shots[id].length) revert NoSuchSpot();
        uint16 bit = uint16(1) << (spot - 1);
        hiddenMask[id] = on ? hiddenMask[id] | bit : hiddenMask[id] & ~bit;
        emit Hidden(id, spot, on);
    }

    function getLoop(uint256 id) external view exists(id)
        returns (Loop memory loop, uint8 count, uint16 hidden)
    {
        return (loops[id], uint8(shots[id].length), hiddenMask[id]);
    }

    function shotsOf(uint256 id) external view exists(id) returns (Shot[] memory) {
        return shots[id];
    }

    function total() external view returns (uint256) { return loops.length; }

    /// @dev Non-empty, and at most `max` UTF-8 characters (continuation bytes are not counted).
    function _check(string calldata s, uint256 max) private pure {
        bytes calldata b = bytes(s);
        if (b.length == 0 || b.length > max * 4) revert BadText();
        uint256 n;
        for (uint256 i; i < b.length; ++i) if (uint8(b[i]) & 0xC0 != 0x80) ++n;
        if (n == 0 || n > max) revert BadText();
    }
}
