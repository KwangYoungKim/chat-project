package com.mychat.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.mychat.domain.ChatParticipant;
import com.mychat.domain.ChatRoom;
import com.mychat.domain.ChatUser;
import com.mychat.domain.ParticipantStatus;
import com.mychat.repository.ChatParticipantRepository;
import com.mychat.repository.ChatRoomRepository;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
@Service
@RequiredArgsConstructor
@Transactional
public class ChatRoomService {
    private final ChatRoomRepository roomRepository;
    private final ChatParticipantRepository participantRepository;

    // 1. 채팅방 생성 (방장은 자동 참여)
    public ChatRoom createRoom(String roomName, ChatUser owner) {
        ChatRoom room = new ChatRoom();
        room.setName(roomName);
        room.setOwner(owner);
        roomRepository.save(room);
        addParticipant(room, owner, ParticipantStatus.JOINED);
        return room;
    }

    // 2. 초대 요청
    public void inviteUser(Long roomId, ChatUser invitee) {
        ChatRoom room = roomRepository.findById(roomId).orElseThrow();
        addParticipant(room, invitee, ParticipantStatus.INVITED);
    }

    // 3. 초대 승낙/거절
    public void handleInvite(Long roomId, Long userId, boolean accept) {
        ChatParticipant p = participantRepository.findByChatRoomIdAndChatUserId(roomId, userId)
                .orElseThrow(() -> new RuntimeException("초대 내역이 없습니다."));
        if (accept) { p.setStatus(ParticipantStatus.JOINED); } 
        else { participantRepository.delete(p); }
    }

    // 4. 강제 탈퇴 (방장 권한 체크 포함)
    public void kickUser(Long roomId, Long targetUserId, ChatUser requester) {
        ChatRoom room = roomRepository.findById(roomId).orElseThrow();
        if (!room.getOwner().getId().equals(requester.getId())) {
            throw new RuntimeException("방장만 강퇴할 수 있습니다.");
        }
        participantRepository.deleteByChatRoomIdAndChatUserId(roomId, targetUserId);
    }

    private void addParticipant(ChatRoom room, ChatUser user, ParticipantStatus status) {
        ChatParticipant p = new ChatParticipant();
        p.setChatRoom(room);
        p.setChatUser(user);
        p.setStatus(status);
        participantRepository.save(p);
    }
    public Optional<ChatRoom> findRoomBetweenUsers(String user1, String user2){

        List<ChatParticipant> list =
                participantRepository.findByChatUserUsername(user1);

        for(ChatParticipant p : list){

            Long roomId = p.getChatRoom().getId();

            List<ChatParticipant> members =
                    participantRepository.findByChatRoomId(roomId);

            boolean exist =
                    members.stream()
                    .anyMatch(m -> m.getChatUser()
                    .getUsername().equals(user2));

            if(exist){
                return Optional.of(p.getChatRoom());
            }
        }

        return Optional.empty();
    }
    public Optional<ChatRoom> findTodayRoom(String user1, String user2){

        LocalDate today = LocalDate.now();

        List<ChatParticipant> list =
            participantRepository.findByChatUserUsername(user1);

        for(ChatParticipant p : list){

            ChatRoom room = p.getChatRoom();

            if(!room.getCreatedDate().equals(today))
                continue;

            boolean exist =
                room.getParticipants()
                    .stream()
                    .anyMatch(m ->
                        m.getChatUser()
                         .getUsername()
                         .equals(user2));

            if(exist)
                return Optional.of(room);
        }

        return Optional.empty();
    }
}